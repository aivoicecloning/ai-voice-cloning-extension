import { useTranslations } from "use-intl";
import { ConsentCheckbox, useDocumentLinks } from "@/components/consent-checkbox";

/** Without it no voice is copied or trained. */
export function VoiceConsent() {
  const t = useTranslations("newVoice");
  const tErrors = useTranslations("errors");
  const links = useDocumentLinks();
  return (
    <ConsentCheckbox name="consent" error={tErrors("consent_required")}>
      {t.rich("consent", links)}
    </ConsentCheckbox>
  );
}
