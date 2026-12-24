import { useLocale, useTranslations } from "use-intl";
import { useState } from "react";
import type { useConfirm } from "@/components/confirm";
import { planNameOf } from "../pricing/plans";
import { isKnownToBrowsers } from "@/shared/locales";
import { api, type Subscription as Details } from "@/lib/api";
import { useErrorText } from "@/lib/use-error-text";
import { useSession } from "./session";

type PlanName = Parameters<ReturnType<typeof useTranslations<"pricing.packages">>>[0];

/** The question is asked by the menu, because its window must stay when the menu closes. */
type Props = Details & { confirm: ReturnType<typeof useConfirm>[0] };

/** What the person is subscribed to, until when, and how to stop paying. */
export function Subscription({ packageId, monthlyTokens, paidUntil, isCanceled, confirm }: Props) {
  const t = useTranslations("account");
  const tPricing = useTranslations("pricing");
  const tPlan = useTranslations("pricing.packages");
  const locale = useLocale();
  const errorText = useErrorText();
  const { refresh } = useSession();
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const name = planNameOf(packageId) as PlanName;
  const date = new Intl.DateTimeFormat(isKnownToBrowsers(locale) ? locale : "en", { dateStyle: "medium" }).format(
    new Date(paidUntil),
  );

  async function cancel() {
    setIsBusy(true);
    setError(undefined);
    try {
      await api.cancelSubscription();
      await refresh();
    } catch (reason) {
      setError(reason);
    }
    setIsBusy(false);
  }

  return (
    <div className="border-t border-line pt-3 text-[15px]">
      <p className="font-medium">{tPlan.has(name) ? tPlan(name) : name}</p>
      <p>{tPricing("tokensPerMonth", { tokens: monthlyTokens })}</p>
      <p className="text-sm text-muted">{t(isCanceled ? "worksUntil" : "renews", { date })}</p>
      {!isCanceled && (
        <button
          type="button"
          onClick={() =>
            confirm({
              title: t("cancelSubscription"),
              text: t("cancelConfirm", { date }),
              onConfirm: () => void cancel(),
            })
          }
          disabled={isBusy}
          className="mt-1 text-sm text-muted underline underline-offset-2 hover:text-ink disabled:opacity-50"
        >
          {t("cancelSubscription")}
        </button>
      )}
      {error !== undefined && (
        <p role="alert" className="mt-1 text-sm text-record">
          {errorText(error)}
        </p>
      )}
    </div>
  );
}
