import { createTranslator } from "use-intl/core";
import type { Project } from "../shared/api-types";
import { directionOf } from "../shared/locales";
import { loadMessages } from "../shared/messages";
import { ApiError, type PageCommand } from "../shared/protocol";
import { callApi } from "./api";
import { signIn } from "./auth";
import { NEW_PROJECT, refreshProjects } from "./menu";
import { getLocale, getMenuProjects } from "./settings";
import { notifyApp } from "./view";

const BADGE_MS = 4000;

type Toast = Omit<Extract<PageCommand, { type: "toast" }>, "type" | "dir">;

async function getTexts() {
  const locale = await getLocale();
  const messages = await loadMessages(locale);
  return { messages, t: createTranslator({ locale, messages, namespace: "extension" }), dir: directionOf(locale) };
}

type Texts = Awaited<ReturnType<typeof getTexts>>;

/** Unlike the text that the menu gives, this one keeps its line breaks. */
async function readSelection(tabId: number, info: chrome.contextMenus.OnClickData): Promise<string> {
  try {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId, frameIds: [info.frameId ?? 0] },
      func: () => getSelection()?.toString(),
    });
    if (result?.trim()) return result;
  } catch {
    // Chrome does not let extensions into its own pages, PDF files and frames of other websites.
  }
  return info.selectionText ?? "";
}

/** Returns false when the page cannot show anything. */
async function command(tabId: number, message: PageCommand): Promise<boolean> {
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ["page.js"] });
    await chrome.tabs.sendMessage(tabId, message, { frameId: 0 });
    return true;
  } catch {
    return false;
  }
}

/** Tells the person on the page itself, or on the icon of the extension where the page cannot be reached. */
async function show(tabId: number, toast: Toast, dir: Texts["dir"]) {
  if (await command(tabId, { type: "toast", dir, ...toast })) return;
  await chrome.action.setBadgeBackgroundColor({ color: toast.tone === "done" ? "#0b6b4b" : "#cf3520" });
  await chrome.action.setBadgeText({ text: toast.tone === "done" ? "✓" : "!" });
  await chrome.action.setTitle({ title: toast.title });
  setTimeout(() => {
    void chrome.action.setBadgeText({ text: "" });
    void chrome.action.setTitle({ title: "" });
  }, BADGE_MS);
}

/** Signs the person in when needed, and returns their projects. */
async function getProjects(): Promise<Project[]> {
  const projects = await refreshProjects();
  if (projects.length > 0) return projects;
  await signIn();
  return refreshProjects();
}

/** Runs the action and tells the person what became of the text. */
async function deliver(tabId: number, text: string, chooseProject: () => Promise<{ id: string; name: string }>) {
  const { messages, t, dir } = await getTexts();
  const errorText = (code: string) =>
    (messages.errors as Record<string, string>)[code] ?? messages.errors.unknown;
  try {
    const { id, name: project } = await chooseProject();
    await callApi({ method: "POST", path: `projects/${id}/texts`, body: { text } });
    await show(tabId, { tone: "done", title: t("saved", { project }) }, dir);
    notifyApp({ type: "changed" });
  } catch (error) {
    const code = error instanceof ApiError ? error.code : "unknown";
    if (code === "unknown") console.error(error);
    // The project may have been deleted elsewhere.
    if (code === "not_found") await refreshProjects().catch(() => {});
    await show(tabId, { tone: "error", title: errorText(code) }, dir);
  }
}

export async function onMenuClick(info: chrome.contextMenus.OnClickData, tab: chrome.tabs.Tab | undefined) {
  const tabId = tab?.id ?? chrome.tabs.TAB_ID_NONE;
  const text = await readSelection(tabId, info);
  const itemId = String(info.menuItemId);

  if (itemId === NEW_PROJECT) {
    const { messages, dir } = await getTexts();
    const { create, name, namePlaceholder, add } = messages.projects;
    const { cancel } = messages.dialog;
    const form = { title: create, label: name, placeholder: namePlaceholder, create: add, cancel };
    if (await command(tabId, { type: "ask-project-name", form, text, dir })) return;
    // The page cannot ask for a name, so the project is named after the page. It can be renamed later.
    await sendToNewProject(tabId, tab?.title?.trim().slice(0, 60) || create, text);
    return;
  }

  const known = (await getMenuProjects()).find(({ id }) => id === itemId);
  if (known) await deliver(tabId, text, () => sendWithSession(known));
  else await deliver(tabId, text, async () => (await getProjects())[0]);
}

/** The session may have ended since the menu was built. */
async function sendWithSession(project: { id: string; name: string }) {
  const projects = await getProjects();
  const found = projects.find(({ id }) => id === project.id);
  if (!found) throw new ApiError("not_found");
  return found;
}

export const sendToNewProject = (tabId: number, name: string, text: string) =>
  deliver(tabId, text, async () => {
    await getProjects();
    const project = await callApi<Project>({ method: "POST", path: "projects", body: { name } });
    await refreshProjects();
    return project;
  });

