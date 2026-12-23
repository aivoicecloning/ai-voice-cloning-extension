import { useLocale, useTranslations } from "use-intl";
import { ApiError } from "@/lib/api";
import { useErrorText } from "@/lib/use-error-text";
import { SITE_URL } from "@/shared/config";
import { sitePath } from "@/shared/locales";

/** Says what went wrong, and where to buy tokens when they have run out. */
export function StudioError({ error, className }: { error: unknown; className: string }) {
  const t = useTranslations("account");
  const locale = useLocale();
  const errorText = useErrorText();
  return (
    <p role="alert" className={`text-record ${className}`}>
      {errorText(error)}{" "}
      {error instanceof ApiError && error.code === "insufficient_tokens" && (
        <a href={SITE_URL + sitePath(locale, "/pricing")} target="_blank" className="underline">
          {t("buy")}
        </a>
      )}
    </p>
  );
}
