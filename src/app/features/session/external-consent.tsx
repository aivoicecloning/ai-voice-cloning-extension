import { useState } from "react";
import { useTranslations } from "use-intl";
import { useErrorText } from "@/lib/use-error-text";
import { useSession } from "./session";

/**
 * Permission to send the voice sample and the text to a partner service when our own servers fail. It is kept in the
 * account, so the website and the extension show the same.
 */
export function ExternalConsent() {
  const t = useTranslations("studio");
  const errorText = useErrorText();
  const { session, allowExternal } = useSession();
  const [chosen, setChosen] = useState<boolean>();
  const [error, setError] = useState<unknown>();

  async function choose(isAllowed: boolean) {
    setError(undefined);
    setChosen(isAllowed);
    try {
      await allowExternal(isAllowed);
    } catch (reason) {
      setError(reason);
    }
    setChosen(undefined);
  }

  return (
    <div>
      <label className="flex gap-2 text-[15px] text-muted">
        <input
          type="checkbox"
          checked={chosen ?? session?.allowExternal ?? false}
          disabled={chosen !== undefined}
          onChange={(event) => void choose(event.target.checked)}
          className="mt-1 size-4 shrink-0 accent-accent"
        />
        {t("allowExternal")}
      </label>
      {error !== undefined && (
        <p role="alert" className="text-sm text-record">
          {errorText(error)}
        </p>
      )}
    </div>
  );
}
