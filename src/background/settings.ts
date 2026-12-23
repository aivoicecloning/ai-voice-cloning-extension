import { isLocale, toLocale, type Locale } from "../shared/locales";
import type { Draft, View } from "../shared/protocol";

type Settings = { view: View; locale: string; projects: MenuProject[] };

export type MenuProject = { id: string; name: string };

async function read<K extends keyof Settings>(key: K): Promise<Settings[K] | undefined> {
  return (await chrome.storage.local.get(key))[key] as Settings[K] | undefined;
}

export const saveSettings = (settings: Partial<Settings>) => chrome.storage.local.set(settings);

export const getView = async (): Promise<View> => (await read("view")) ?? "tab";

export const getMenuProjects = async (): Promise<MenuProject[]> => (await read("projects")) ?? [];

export async function getLocale(): Promise<Locale> {
  const saved = await read("locale");
  return saved && isLocale(saved) ? saved : toLocale(chrome.i18n.getUILanguage());
}

/** Kept until the browser is closed. */
export const saveDraft = (draft: Draft) => chrome.storage.session.set({ draft });

export const getDraft = async (): Promise<Draft | null> =>
  ((await chrome.storage.session.get("draft")).draft as Draft | undefined) ?? null;
