/** Works on the website of the service: passes on that the account or the projects have changed. */
document.addEventListener("voice-cloning:changed", () => {
  // The extension may have been updated since the page was opened, then this script has nobody to talk to.
  if (chrome.runtime?.id) void chrome.runtime.sendMessage({ type: "site-changed" }).catch(() => {});
});
