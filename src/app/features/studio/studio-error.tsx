import { useState } from "react";
import { useTranslations } from "use-intl";
import { usePaywall } from "@/features/pricing/paywall-provider";
import { useSession } from "@/features/session/session";
import { ApiError } from "@/lib/api";
import { useErrorText } from "@/lib/use-error-text";

export const isOutOfTokens = (error: unknown) => error instanceof ApiError && error.code === "insufficient_tokens";

/** Says what went wrong, and offers to buy tokens when they have run out. */
export function StudioError({ error, className }: { error: unknown; className: string }) {
  const t = useTranslations("account");
  const errorText = useErrorText();
  const openPaywall = usePaywall();
  const { session } = useSession();
  const [balance] = useState(session?.balance);
  // The missing tokens have been bought.
  if (isOutOfTokens(error) && session?.balance !== balance) return null;

  return (
    <p role="alert" className={`text-record ${className}`}>
      {errorText(error)}{" "}
      {isOutOfTokens(error) && (
        <button type="button" onClick={openPaywall} className="underline">
          {t("buy")}
        </button>
      )}
    </p>
  );
}
