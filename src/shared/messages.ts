import type en from "../../messages/en.json";
import type { Locale } from "./locales";

export type Messages = typeof en;

declare module "use-intl" {
  interface AppConfig {
    Locale: Locale;
    Messages: Messages;
  }
}

export async function loadMessages(locale: Locale): Promise<Messages> {
  const response = await fetch(chrome.runtime.getURL(`messages/${locale}.json`));
  return response.json();
}
