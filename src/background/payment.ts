import { sitePath } from "../shared/locales";
import type { Purchase } from "../shared/protocol";
import { callApi } from "./api";
import { isAppOpen, notifyApp } from "./view";

/** What the tab with the payment page was opened for. */
type Payment = { orderId: string; cameFrom: number | undefined };

const keyOf = (tabId: number) => `payment-${tabId}`;

/** Every payment is finished once. */
async function take(tabId: number): Promise<Payment | undefined> {
  const key = keyOf(tabId);
  const payment = (await chrome.storage.session.get(key))[key] as Payment | undefined;
  if (payment) await chrome.storage.session.remove(key);
  return payment;
}

/** Opens the page where the card is entered. The website allows it only to people who have signed in. */
export async function buy({ packageId, promoCode, email, locale, windowId }: Purchase) {
  const { orderId, url } = await callApi<{ orderId: string; url: string }>({
    method: "POST",
    path: "billing/orders",
    body: { packageId, promoCode, email, locale, returnPath: sitePath(locale, "/app") },
  });
  const [current] = await chrome.tabs.query({ active: true, windowId });
  const { id } = await chrome.tabs.create({ url, windowId });
  await chrome.storage.session.set({ [keyOf(id!)]: { orderId, cameFrom: current?.id } satisfies Payment });
}

/**
 * The payment page has led to the website. A person who came from the extension goes back to where they were.
 * If the extension has been closed meanwhile, the website stays open and tells about the payment itself.
 */
export async function onPaymentReturn(tabId: number, isUnpaid: boolean) {
  const payment = await take(tabId);
  if (!payment || !(await isAppOpen())) return;
  // The tab where the person was may have been closed.
  if (payment.cameFrom) await chrome.tabs.update(payment.cameFrom, { active: true }).catch(() => {});
  await chrome.tabs.remove(tabId);
  notifyApp({ type: "payment-left", orderId: payment.orderId, isUnpaid });
}

/** The person has closed the payment page, before or after paying. */
export async function onTabClose(tabId: number) {
  const payment = await take(tabId);
  if (payment) notifyApp({ type: "payment-left", orderId: payment.orderId, isUnpaid: true });
}
