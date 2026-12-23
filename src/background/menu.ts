import type { Project } from "../shared/api-types";
import { loadMessages } from "../shared/messages";
import { DEFAULT_PROJECT_NAME, withFullNames } from "../shared/projects";
import { callApi } from "./api";
import { getLocale, getMenuProjects, saveSettings } from "./settings";

const ROOT = "root";
export const NEW_PROJECT = "new";

/** Stands for the default project while its identifier is not known: the person has not signed in yet. */
export const DEFAULT_PROJECT = "default";

/** In a menu "&" marks a shortcut key, and "%s" is replaced with the selected text. */
const toTitle = (name: string) => name.replaceAll("&", "&&").replaceAll("%s", "%\u200bs");

let queue = Promise.resolve();

/** Changes go one after another, otherwise two of them would create the same item twice. */
export function rebuildMenu(): Promise<void> {
  queue = queue.then(build).catch((error: unknown) => console.error("The menu was not built", error));
  return queue;
}

async function build() {
  const [projects, { projects: texts }] = await Promise.all([getMenuProjects(), getLocale().then(loadMessages)]);
  const items = projects.length > 0 ? projects : [{ id: DEFAULT_PROJECT, name: DEFAULT_PROJECT_NAME }];

  await chrome.contextMenus.removeAll();
  const contexts: [`${chrome.contextMenus.ContextType}`] = ["selection"];
  chrome.contextMenus.create({ id: ROOT, title: chrome.runtime.getManifest().name, contexts });
  for (const { id, name } of items) {
    chrome.contextMenus.create({ id, parentId: ROOT, title: toTitle(name), contexts });
  }
  chrome.contextMenus.create({ id: "separator", parentId: ROOT, type: "separator", contexts });
  chrome.contextMenus.create({ id: NEW_PROJECT, parentId: ROOT, title: `${texts.create}…`, contexts });
}

/** Loads the projects, the default one first, and shows them in the menu. */
export async function refreshProjects(): Promise<Project[]> {
  const projects = withFullNames(await callApi<Project[]>({ method: "GET", path: "projects" }));
  await saveSettings({ projects: projects.map(({ id, name }) => ({ id, name })) });
  await rebuildMenu();
  return projects;
}
