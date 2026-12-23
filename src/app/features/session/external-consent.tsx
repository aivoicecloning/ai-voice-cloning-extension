import { useTranslations } from "use-intl";
import { useSession } from "./session";

/** Permission to send the voice sample and the text to a partner service, which is faster than our own servers. */
export function ExternalConsent() {
  const t = useTranslations("studio");
  const { allowExternal, setAllowExternal } = useSession();
  return (
    <label className="flex gap-2 text-[15px] text-muted">
      <input
        type="checkbox"
        checked={allowExternal}
        onChange={(event) => setAllowExternal(event.target.checked)}
        className="mt-1 size-4 shrink-0 accent-accent"
      />
      <span>
        {t("allowExternal")}
        {!allowExternal && <span className="block text-sm">{t("allowExternalHint")}</span>}
      </span>
    </label>
  );
}
