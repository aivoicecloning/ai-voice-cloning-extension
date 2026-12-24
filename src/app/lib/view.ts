import type { Purchase, View } from "@/shared/protocol";
import { ask } from "./worker";

/** The tab and the side panel are the same application at two addresses. */
export const view: View = location.pathname.endsWith("panel.html") ? "panel" : "tab";

let windowId: number = chrome.windows.WINDOW_ID_NONE;
void chrome.windows.getCurrent().then(({ id }) => (windowId = id!));

/** Nothing may be awaited before asking: Chrome opens the side panel only in direct response to a click. */
export const switchView = () => ask<void>({ type: "switch-view", to: view === "tab" ? "panel" : "tab", windowId });

/** The page where the card is entered opens in the window of the person. */
export const openPayment = (purchase: Omit<Purchase, "windowId">) => ask<void>({ type: "buy", ...purchase, windowId });
