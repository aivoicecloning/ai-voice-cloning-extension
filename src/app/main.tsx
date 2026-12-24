import "@fontsource-variable/onest";
import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { IntlProvider } from "use-intl";
import { PaywallProvider } from "@/features/pricing/paywall-provider";
import { ProjectsApp } from "@/features/projects/projects-app";
import { SessionProvider } from "@/features/session/session";
import { view } from "@/lib/view";
import { ask, onAppEvent } from "@/lib/worker";
import { directionOf, toLocale, type Locale } from "@/shared/locales";
import { loadMessages, type Messages } from "@/shared/messages";
import type { Draft, StartState } from "@/shared/protocol";
import "./app.css";

type Language = { locale: Locale; messages: Messages };

const loadLanguage = async (locale: Locale): Promise<Language> => ({ locale, messages: await loadMessages(locale) });

function App({ draft, initialLanguage }: { draft: Draft | null; initialLanguage: Language }) {
  const [{ locale, messages }, setLanguage] = useState(initialLanguage);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = directionOf(locale);
  }, [locale]);

  function changeLocale(next: Locale) {
    void loadLanguage(next).then(setLanguage);
    void ask({ type: "save-locale", locale: next });
  }

  return (
    <IntlProvider locale={locale} messages={messages} timeZone={Intl.DateTimeFormat().resolvedOptions().timeZone}>
      <SessionProvider>
        <PaywallProvider>
          <ProjectsApp draft={draft} onLocale={changeLocale} />
        </PaywallProvider>
      </SessionProvider>
    </IntlProvider>
  );
}

if (view === "panel") onAppEvent("close-panel", () => window.close());

const { locale, draft } = await ask<StartState>({ type: "start" });
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App draft={draft} initialLanguage={await loadLanguage(toLocale(locale))} />
  </StrictMode>,
);
