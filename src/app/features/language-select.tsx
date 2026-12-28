import { useLocale, useTranslations } from "use-intl";
import { ListSelect } from "@/components/list-select";
import { LOCALE_NAMES, LOCALES, type Locale } from "@/shared/locales";

type Props = { className: string; display?: string; onLocale: (locale: Locale) => void };

const OPTIONS = LOCALES.map((code) => ({ value: code, name: LOCALE_NAMES[code] }));

/** The language of the interface. */
export function LanguageSelect({ className, display, onLocale }: Props) {
  const t = useTranslations("nav");
  return (
    <ListSelect
      label={t("language")}
      value={useLocale()}
      options={OPTIONS}
      onChange={(value) => onLocale(value as Locale)}
      display={display}
      className={className}
    />
  );
}
