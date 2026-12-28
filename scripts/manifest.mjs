export function createManifest({ version, siteUrl, key }) {
  const site = `${new URL(siteUrl).origin}/*`;
  return {
    manifest_version: 3,
    // Both come from "public/_locales", in the language of the browser.
    name: "__MSG_appName__",
    description: "__MSG_shortDesc__",
    version,
    default_locale: "en",
    minimum_chrome_version: "116",
    ...(key && { key }),
    icons: { 16: "icons/16.png", 32: "icons/32.png", 48: "icons/48.png", 128: "icons/128.png" },
    action: { default_icon: { 16: "icons/16.png", 32: "icons/32.png" } },
    background: { service_worker: "background.js", type: "module" },
    // The noise reduction is WebAssembly.
    content_security_policy: { extension_pages: "script-src 'self' 'wasm-unsafe-eval'; object-src 'self'" },
    side_panel: { default_path: "panel.html" },
    content_scripts: [{ matches: [site], js: ["site.js"], run_at: "document_start" }],
    // activeTab opens a page only after a click in the menu, so there is no access to all websites.
    permissions: ["sidePanel", "contextMenus", "storage", "identity", "activeTab", "scripting"],
    host_permissions: [site],
  };
}
