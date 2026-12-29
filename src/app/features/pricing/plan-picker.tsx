import { useLocale, useTranslations } from "use-intl";
import { useState, type FormEvent } from "react";
import { ConsentCheckbox, useDocumentLinks } from "@/components/consent-checkbox";
import { field, primaryButton } from "@/components/styles";
import { isKnownToBrowsers } from "@/shared/locales";
import type { TokenPackage } from "@/lib/api";
import { CurrencySwitch } from "./currency-switch";
import { findBestValue, findCurrencies, findYearDiscount, groupPlans, inCurrency, isSubscription, offerOf, planNameOf, type Choice, type Currency, type Period } from "./plans";

type PlanName = Parameters<ReturnType<typeof useTranslations<"pricing.packages">>>[0];

type Props = {
  packages: TokenPackage[];
  /** Shown until the person chooses another one. */
  suggestedCurrency: Currency;
  /** What was chosen before, if the window is shown again. */
  initial?: Choice;
  onBuy: (choice: Choice) => void;
};

const PERIODS: Period[] = ["month", "year"];

/** Subscriptions and the single purchase side by side, one button for all of them. */
export function PlanPicker({ packages, suggestedCurrency, initial, onBuy }: Props) {
  const t = useTranslations("pricing");
  const tPlan = useTranslations("pricing.packages");
  const tErrors = useTranslations("errors");
  const links = useDocumentLinks();
  const locale = useLocale();
  const currencies = findCurrencies(packages);
  const mainCurrency = packages[0]?.currency;
  // A choice made before says nothing about the main currency.
  const [chosenCurrency, setCurrency] = useState(initial && (initial.currency ?? mainCurrency));
  const currency = [chosenCurrency, suggestedCurrency, mainCurrency]
    .map((wanted) => currencies.find((one) => one === wanted))
    .find(Boolean);
  const plans = groupPlans(inCurrency(packages, currency));
  const [period, setPeriod] = useState<Period>(initial?.packageId.endsWith("-month") ? "month" : "year");
  const [name, setName] = useState(() => (initial ? planNameOf(initial.packageId) : findBestValue(plans, "year")));
  const [promoCode, setPromoCode] = useState(initial?.promoCode ?? "");

  const plan = plans.find((one) => one.name === name) ?? plans[0];
  if (!plan) return <p className="text-muted">{tErrors("service_unavailable")}</p>;

  const offer = offerOf(plan, period);
  const bestValue = findBestValue(plans, period);
  const discount = findYearDiscount(plans);
  const hasPeriods = plans.some(({ month, year }) => month && year);
  const isPromoWrong = promoCode.trim() !== "" && !offer.acceptsPromo;

  const numbers = isKnownToBrowsers(locale) ? locale : "en";
  const formatPrice = (value: number, currency: string) =>
    new Intl.NumberFormat(numbers, {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
      trailingZeroDisplay: "stripIfInteger",
    }).format(value);

  function submit(event: FormEvent) {
    event.preventDefault();
    onBuy({ packageId: offer.id, currency: currency === mainCurrency ? undefined : currency, promoCode: promoCode.trim() || undefined });
  }

  return (
    // Not an action: React would show what follows a little later, and a double click would order twice.
    <form onSubmit={submit}>
      <div className="flex flex-wrap items-center justify-center gap-3">
        {hasPeriods && (
          <div role="radiogroup" className="flex w-fit max-w-full rounded-full border border-line p-1">
            {PERIODS.map((one) => (
              <label
                key={one}
                className="flex min-h-10 cursor-pointer items-center gap-x-1.5 rounded-full px-3 font-medium max-sm:text-sm sm:px-5 transition-colors has-checked:bg-accent has-checked:text-on-accent has-focus-visible:outline-2 has-focus-visible:outline-accent"
              >
                <input
                  type="radio"
                  name="period"
                  value={one}
                  checked={one === period}
                  onChange={() => setPeriod(one)}
                  className="sr-only"
                />
                {t(one)}
                {one === "year" && discount > 0 && (
                  <span dir="ltr" className="text-sm tabular-nums">
                    {new Intl.NumberFormat(numbers, { style: "percent" }).format(-discount)}
                  </span>
                )}
              </label>
            ))}
          </div>
        )}
        {currency && currencies.length > 1 && (
          <CurrencySwitch currencies={currencies} value={currency} onChange={setCurrency} />
        )}
      </div>
      <ul className="mt-7 grid gap-4 sm:grid-cols-3">
        {plans.map((one) => {
          const offered = offerOf(one, period);
          const { tokens, price, months } = offered;
          return (
            <li key={one.name} className="grid">
              <label className="relative flex cursor-pointer flex-col rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-accent has-checked:border-accent has-checked:bg-accent-soft has-focus-visible:outline-2 has-focus-visible:outline-accent max-sm:grid max-sm:grid-cols-[minmax(min-content,1fr)_auto] max-sm:gap-x-3 sm:p-5">
                <input
                  type="radio"
                  name="plan"
                  value={one.name}
                  checked={one.name === plan.name}
                  onChange={() => setName(one.name)}
                  className="sr-only"
                />
                {one.name === bestValue && (
                  <span className="absolute -top-3 start-4 rounded-full bg-accent px-3 py-0.5 text-sm font-medium text-on-accent">
                    {t("bestValue")}
                  </span>
                )}
                <span className="text-lg font-medium">{tPlan.has(one.name as PlanName) ? tPlan(one.name as PlanName) : one.name}</span>
                <span className="max-sm:text-end sm:mt-2">
                  <span className="text-2xl font-semibold tabular-nums sm:text-3xl">
                    {formatPrice(price / Math.max(months, 1), offered.currency)}
                  </span>
                  {months > 0 && <span className="inline-block text-sm text-muted">&nbsp;{t("perMonth")}</span>}
                </span>
                <span className="max-sm:col-span-full max-sm:text-sm sm:mt-3">{t(months > 0 ? "tokensPerMonth" : "tokens", { tokens })}</span>
                {!!offered.limits?.trainings && (
                  <span className="mt-1 text-sm text-muted max-sm:col-span-full">{t("trainings", { count: offered.limits.trainings })}</span>
                )}
              </label>
            </li>
          );
        })}
      </ul>
      {/* All of them take their place, so that nothing moves when another plan is chosen. */}
      <div className="mt-4 grid text-sm text-muted *:[grid-area:1/1]">
        {plans.some(({ once }) => !once) && <p className={isPromoWrong || offer.months === 0 ? "invisible" : ""}>{t("limitNote")}</p>}
        <p className={isPromoWrong || offer.months > 0 ? "invisible" : ""}>{t("once")}</p>
        {isPromoWrong && (
          <p role="alert" className="text-record">
            {tErrors("promo_not_allowed")}
          </p>
        )}
      </div>
      <div className="mt-5">
        <ConsentCheckbox name="agreed" error={tErrors("terms_required")}>
          {t.rich("agreement", links)}
        </ConsentCheckbox>
      </div>
      <div className="mt-5 grid items-end gap-3 sm:grid-cols-[14rem_1fr]">
        <label className="grid gap-1.5 text-[15px]">
          {t("promo")}
          <input
            name="promo"
            value={promoCode}
            onChange={(event) => setPromoCode(event.target.value)}
            maxLength={36}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            dir="ltr"
            aria-invalid={isPromoWrong}
            className={field}
          />
        </label>
        <button
          type="submit"
          disabled={isPromoWrong}
          className={primaryButton}
        >
          {t(isSubscription(offer.id) ? "subscribe" : "buy")}
        </button>
      </div>
    </form>
  );
}
