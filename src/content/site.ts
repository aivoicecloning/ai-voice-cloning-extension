import type { ContentRequest } from "../shared/protocol";

/** Works on the website of the service: passes on what has happened there. */
function tell(request: ContentRequest) {
  // The extension may have been updated since the page was opened, then this script has nobody to talk to.
  if (chrome.runtime?.id) void chrome.runtime.sendMessage(request).catch(() => {});
}

document.addEventListener("voice-cloning:changed", () => tell({ type: "site-changed" }));

// The payment page leads here. The worker knows whether the payment was started in the extension.
const parameters = new URLSearchParams(location.search);
if (parameters.has("order")) tell({ type: "payment-returned", isUnpaid: parameters.has("payment") });
