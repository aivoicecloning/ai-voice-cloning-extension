import { useLocale, useTranslations } from "use-intl";
import { LOCALE_NAMES, LOCALES, type Locale } from "@/shared/locales";

type Props = { className: string; onLocale: (locale: Locale) => void };

/** The language of the interface. */
export function LanguageSelect({ className, onLocale }: Props) {
  const t = useTranslations("nav");
  return (
    <select
      aria-label={t("language")}
      value={useLocale()}
      onChange={(event) => onLocale(event.target.value as Locale)}
      className={className}
    >
      {LOCALES.map((code) => (
        <option key={code} value={code}>
          {LOCALE_NAMES[code]}
        </option>
      ))}
    </select>
  );
}
