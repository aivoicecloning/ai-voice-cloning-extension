import { useState } from "react";
import { useLocale, useTranslations } from "use-intl";
import { Icon } from "@/components/icons";
import { secondaryButton } from "@/components/styles";
import { useErrorText } from "@/lib/use-error-text";
import { SITE_URL } from "@/shared/config";
import { sitePath } from "@/shared/locales";
import { PersonalDataCheckbox, useIsRussia } from "./personal-data";
import { useSession } from "./session";

/**
 * Telegram lets people sign in only on the website. The session is shared, so the extension learns about it by itself.
 */
export function SignInButtons() {
  const t = useTranslations("extension");
  const tAccount = useTranslations("account");
  const locale = useLocale();
  const isRussia = useIsRussia();
  const [hasAgreed, setHasAgreed] = useState(false);
  const errorText = useErrorText();
  const { signIn } = useSession();
  const [isWaiting, setIsWaiting] = useState(false);
  const [error, setError] = useState<unknown>();

  async function start() {
    setIsWaiting(true);
    setError(undefined);
    try {
      await signIn(true);
    } catch (reason) {
      setError(reason);
    }
    setIsWaiting(false);
  }

  return (
    <div className="grid gap-2">
      <PersonalDataCheckbox checked={hasAgreed} onChange={setHasAgreed} />
      <button type="button" onClick={start} disabled={isWaiting || (isRussia && !hasAgreed)} className={secondaryButton}>
        <svg viewBox="0 0 24 24" className="size-5 shrink-0" aria-hidden>
          <path fill="#4285f4" d="M22.6 12.3c0-.8-.1-1.5-.2-2.3H12v4.3h5.9a5 5 0 0 1-2.2 3.3v2.8h3.6c2.1-2 3.3-4.8 3.3-8.1Z" />
          <path fill="#34a853" d="M12 23c3 0 5.5-1 7.3-2.6l-3.6-2.8a6.6 6.6 0 0 1-9.9-3.5H2.2v2.9A11 11 0 0 0 12 23Z" />
          <path fill="#fbbc05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7H2.2a11 11 0 0 0 0 9.9l3.6-2.8Z" />
          <path fill="#ea4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.6l3.2-3.1A11 11 0 0 0 2.2 7l3.6 2.9A6.6 6.6 0 0 1 12 5.4Z" />
        </svg>
        {t("signIn")}
      </button>
      <a href={SITE_URL + sitePath(locale, "/settings")} target="_blank" rel="noreferrer" className={secondaryButton}>
        <Icon name="telegram" />
        {tAccount("telegram")}
      </a>
      {error !== undefined && (
        <p role="alert" className="text-sm text-record">
          {errorText(error)}
        </p>
      )}
    </div>
  );
}
