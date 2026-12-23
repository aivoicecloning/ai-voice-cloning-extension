/** Names of languages in the Chrome Web Store. The store does not know Burmese, Khmer and Lao. */
const STORE_LOCALES = { tl: ["fil"], pt: ["pt_BR", "pt_PT"], zh: ["zh_CN", "zh_TW"], my: [], km: [], lo: [] };

export const storeLocales = (locale) => STORE_LOCALES[locale] ?? [locale];

export function createManifest({ version, siteUrl, key }) {
  const site = `${new URL(siteUrl).origin}/*`;
  return {
    manifest_version: 3,
    name: "AI Voice Cloning",
    description: "__MSG_description__",
    version,
    default_locale: "en",
    minimum_chrome_version: "116",
    ...(key && { key }),
    icons: { 16: "icons/16.png", 32: "icons/32.png", 48: "icons/48.png", 128: "icons/128.png" },
    action: { default_icon: { 16: "icons/16.png", 32: "icons/32.png" } },
    background: { service_worker: "background.js", type: "module" },
    side_panel: { default_path: "panel.html" },
    content_scripts: [{ matches: [site], js: ["site.js"], run_at: "document_start" }],
    // activeTab opens a page only after a click in the menu, so there is no access to all websites.
    permissions: ["sidePanel", "contextMenus", "storage", "identity", "activeTab", "scripting"],
    host_permissions: [site],
  };
}
