import { useLocale } from "use-intl";
import { useMemo } from "react";
import { isKnownToBrowsers, isLocale, LOCALE_NAMES } from "@/shared/locales";

const ownNameOf = (code: string) => (isLocale(code) ? LOCALE_NAMES[code] : code);

/** Names of languages in the language of the interface, starting with a capital letter. */
export function useLanguageNames() {
  const locale = useLocale();
  return useMemo(() => {
    const names = isKnownToBrowsers(locale) ? new Intl.DisplayNames([locale], { type: "language" }) : undefined;
    const nameOf = (code: string) => {
      const name = names?.of(code) ?? ownNameOf(code);
      return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
    };
    const sort = (codes: string[]) => codes.toSorted((a, b) => nameOf(a).localeCompare(nameOf(b), locale));
    return { nameOf, sort };
  }, [locale]);
}
