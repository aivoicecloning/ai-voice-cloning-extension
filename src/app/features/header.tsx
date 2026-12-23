import type { Ref } from "react";
import { useLocale, useTranslations } from "use-intl";
import { Icon } from "@/components/icons";
import { iconButton } from "@/components/styles";
import { AccountMenu } from "@/features/session/account-menu";
import { switchView, view } from "@/lib/view";
import { SITE_URL } from "@/shared/config";
import { sitePath, type Locale } from "@/shared/locales";
import { LanguageSelect } from "./language-select";

const LINKS = [
  { key: "howItWorks", path: "/#how-it-works" },
  { key: "useCases", path: "/use-cases" },
  { key: "pricing", path: "/pricing" },
  { key: "faq", path: "/#faq" },
  { key: "about", path: "/about" },
] as const;

function toggleTheme() {
  const root = document.documentElement;
  root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
  localStorage.setItem("theme", root.dataset.theme);
}

type Props = {
  /** The place for the tokens in the header of the tab. */
  tokensRef: Ref<HTMLDivElement>;
  onLocale: (locale: Locale) => void;
};

/** The tab has the header of the web app. The side panel is narrow, and its header is thin. */
export function Header({ tokensRef, onLocale }: Props) {
  const t = useTranslations("extension");
  const tNav = useTranslations("nav");
  const locale = useLocale();
  const isTab = view === "tab";
  const label = t(isTab ? "toPanel" : "toTab");

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-bg/90 backdrop-blur">
      <div className={`mx-auto flex max-w-6xl items-center gap-1 px-3 lg:px-6 ${isTab ? "h-16" : "h-10"}`}>
        <div
          className={`me-auto flex min-w-0 items-center gap-2 ${isTab ? "min-[75rem]:me-0 min-[75rem]:min-w-max min-[75rem]:shrink-[999] min-[75rem]:basis-[18rem]" : ""}`}
        >
          <img src="/icons/icon.svg" alt="" className={isTab ? "size-7" : "size-5"} />
          {/* Above the side panel Chrome itself shows the name of the extension. */}
          {isTab && <span className="truncate font-semibold tracking-tight sm:text-lg">AI Voice Cloning</span>}
        </div>
        {isTab && (
          <>
            {/* Only where there is room for them. Those that still do not fit go to the second line, which is cut off. */}
            <nav
              aria-label={tNav("main")}
              className="me-auto hidden h-10 flex-wrap overflow-hidden text-[15px] min-[75rem]:flex"
            >
              {LINKS.map(({ key, path }) => (
                <a
                  key={key}
                  href={SITE_URL + sitePath(locale, path)}
                  target="_blank"
                  className="flex h-10 items-center rounded-lg px-2 whitespace-nowrap text-muted -outline-offset-2 transition-colors hover:text-ink"
                >
                  {tNav(key)}
                </a>
              ))}
            </nav>
            <div ref={tokensRef} className="me-2 max-sm:hidden" />
            {/* Only the code of the language is seen: the real list lies over it, invisible. */}
            <span className="relative flex h-9 shrink-0 items-center gap-1 rounded-lg border border-line px-2 text-[15px] transition-colors hover:border-accent has-focus-visible:outline-2 has-focus-visible:outline-accent">
              <span aria-hidden className="capitalize">
                {locale}
              </span>
              <Icon name="chevron" className="size-3.5" />
              <LanguageSelect onLocale={onLocale} className="absolute inset-0 w-full opacity-0" />
            </span>
          </>
        )}
        <button
          type="button"
          onClick={() => void switchView().catch(console.error)}
          aria-label={label}
          title={label}
          className={iconButton}
        >
          <Icon name={isTab ? "panel" : "tab"} className="size-5 rtl:-scale-x-100" />
        </button>
        <button type="button" onClick={toggleTheme} aria-label={tNav("theme")} title={tNav("theme")} className={iconButton}>
          <Icon name="theme" />
        </button>
        <AccountMenu onLocale={onLocale} />
      </div>
    </header>
  );
}
