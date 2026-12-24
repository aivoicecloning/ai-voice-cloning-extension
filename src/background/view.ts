import type { AppEvent, View } from "../shared/protocol";
import { getView, saveSettings } from "./settings";

const TAB_PAGE = "tab.html";

/** Tells the open tab and side panels. Nobody may be listening, and that is fine. */
export const notifyApp = (event: AppEvent) => void chrome.runtime.sendMessage(event).catch(() => {});

async function findTabs(): Promise<number[]> {
  const contexts = await chrome.runtime.getContexts({ contextTypes: [chrome.runtime.ContextType.TAB] });
  return contexts.filter(({ documentUrl }) => documentUrl?.includes(TAB_PAGE)).map(({ tabId }) => tabId);
}

export async function isAppOpen(): Promise<boolean> {
  const { TAB, SIDE_PANEL } = chrome.runtime.ContextType;
  const contexts = await chrome.runtime.getContexts({ contextTypes: [TAB, SIDE_PANEL] });
  return contexts.some(({ documentUrl }) => /\/(tab|panel)\.html/.test(documentUrl ?? ""));
}

/** In the panel mode Chrome opens and closes the panel by itself, and `onIconClick` is not called. */
export async function applyView() {
  await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: (await getView()) === "panel" });
}

/** Longer than a double click. */
const REPEATED_PRESS_MS = 500;
let pressedAt = 0;

/**
 * Opens the service in a tab, or closes it if it is open. Chrome can be slow to start the worker and then delivers all
 * presses at once: without the pause they would open two tabs, or close the tab right after it has opened.
 */
export async function onIconClick(windowId: number) {
  if (Date.now() - pressedAt < REPEATED_PRESS_MS) return;
  pressedAt = Date.now();
  const tabs = await findTabs();
  if (tabs.length > 0) await closeTabs(tabs);
  else await chrome.tabs.create({ url: TAB_PAGE, windowId });
}

/**
 * Must be called without waiting for anything before it: Chrome opens the panel only in direct response to a click.
 * If the panel does not open, the tab stays.
 */
export async function switchView(to: View, windowId: number) {
  if (to === "panel") await chrome.sidePanel.open({ windowId });
  await saveSettings({ view: to });
  await applyView();
  if (to === "panel") {
    await closeTabs(await findTabs());
  } else {
    await chrome.tabs.create({ url: TAB_PAGE, windowId });
    notifyApp({ type: "close-panel" });
  }
}

/** A window closes together with its last tab, so it gets an empty one first. */
async function closeTabs(ids: number[]) {
  for (const id of ids) {
    const { windowId } = await chrome.tabs.get(id);
    const inWindow = await chrome.tabs.query({ windowId });
    if (inWindow.length === 1) await chrome.tabs.create({ windowId });
    await chrome.tabs.remove(id);
  }
}
