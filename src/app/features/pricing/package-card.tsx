import { useLocale, useTranslations } from "use-intl";
import { card, primaryButton, secondaryButton } from "@/components/styles";
import type { TokenPackage } from "@/lib/api";
import { isKnownToBrowsers } from "@/shared/locales";

type PackageName = Parameters<ReturnType<typeof useTranslations<"pricing.packages">>>[0];

type Props = { offer: TokenPackage; isBestValue: boolean; isBusy: boolean; isDisabled: boolean; onBuy: () => void };

/** The one with the cheapest tokens. */
export const findBestValue = (packages: TokenPackage[]) =>
  packages.toSorted((a, b) => a.price / a.tokens - b.price / b.tokens)[0]?.id;

/** Takes one line in the side panel, so that all packages fit into the window. */
export function PackageCard({ offer, isBestValue, isBusy, isDisabled, onBuy }: Props) {
  const { id, tokens, price, currency } = offer;
  const t = useTranslations("pricing");
  const tPackage = useTranslations("pricing.packages");
  const locale = useLocale();
  const name = tPackage.has(id as PackageName) ? tPackage(id as PackageName) : id;

  const format = (value: number) =>
    new Intl.NumberFormat(isKnownToBrowsers(locale) ? locale : "en", {
      style: "currency",
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 3,
    }).format(value);

  return (
    <li
      className={`${card} relative flex flex-col p-4 max-sm:grid max-sm:grid-cols-[1fr_auto] max-sm:items-center max-sm:gap-x-4 sm:p-5 ${isBestValue ? "border-accent!" : ""}`}
    >
      {isBestValue && (
        <span className="absolute -top-3 start-4 rounded-full bg-accent px-3 py-0.5 text-sm font-medium text-on-accent">
          {t("bestValue")}
        </span>
      )}
      <h3 className="text-lg font-medium">{name}</h3>
      <p className="text-2xl font-semibold tabular-nums max-sm:text-end sm:mt-2 sm:text-4xl">{format(price)}</p>
      <div className="max-sm:text-sm sm:mt-3 sm:mb-5">
        <p>{t("tokens", { tokens })}</p>
        <p className="mt-1 text-muted">{t("perThousand", { price: format((price / tokens) * 1000) })}</p>
      </div>
      <button
        type="button"
        onClick={onBuy}
        disabled={isDisabled}
        aria-busy={isBusy}
        className={`${isBestValue ? primaryButton : secondaryButton} mt-auto aria-busy:animate-pulse aria-busy:cursor-progress aria-busy:opacity-100`}
      >
        {t("buy")}
        <span className="sr-only">: {name}</span>
      </button>
    </li>
  );
}
