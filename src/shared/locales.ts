export const LOCALE_NAMES = {
  en: "English",
  da: "Dansk",
  de: "Deutsch",
  es: "Español",
  tl: "Filipino",
  fr: "Français",
  id: "Indonesia",
  it: "Italiano",
  sw: "Kiswahili",
  ms: "Melayu",
  nl: "Nederlands",
  no: "Norsk",
  pl: "Polski",
  pt: "Português",
  fi: "Suomi",
  sv: "Svenska",
  vi: "Tiếng Việt",
  tr: "Türkçe",
  el: "Ελληνικά",
  ru: "Русский",
  he: "עברית",
  ar: "العربية",
  hi: "हिन्दी",
  th: "ไทย",
  lo: "ລາວ",
  my: "မြန်မာ",
  km: "ខ្មែរ",
  ko: "한국어",
  ja: "日本語",
  zh: "中文",
} as const;

export type Locale = keyof typeof LOCALE_NAMES;

export const LOCALES = Object.keys(LOCALE_NAMES) as Locale[];

export const isLocale = (code: string): code is Locale => code in LOCALE_NAMES;

/** Chrome calls some languages differently. */
const CHROME_NAMES: Record<string, Locale> = { fil: "tl", nb: "no", nn: "no", iw: "he", in: "id" };

export function toLocale(chromeLanguage: string): Locale {
  const code = chromeLanguage.toLowerCase().split(/[-_]/)[0];
  const locale = CHROME_NAMES[code] ?? code;
  return isLocale(locale) ? locale : "en";
}

export const directionOf = (locale: Locale): "ltr" | "rtl" => (locale === "ar" || locale === "he" ? "rtl" : "ltr");

const UNKNOWN_TO_BROWSERS: readonly Locale[] = ["km", "lo", "my"];

/** Chrome knows no names of languages in these languages. */
export const isKnownToBrowsers = (locale: Locale) => !UNKNOWN_TO_BROWSERS.includes(locale);

/** English lives at the root of the website, every other language under its code. */
export const sitePath = (locale: Locale, path: string) => (locale === "en" ? path : `/${locale}${path}`);
