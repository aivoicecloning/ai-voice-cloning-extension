import { SITE_URL } from "../shared/config";
import { sitePath } from "../shared/locales";
import { getLocale } from "./settings";

const pageOf = async (path: string) => SITE_URL + sitePath(await getLocale(), path);

/** Shows how to pin the icon and where to begin. */
export const openWelcome = async () => chrome.tabs.create({ url: await pageOf("/welcome") });

/** Chrome opens it after the extension has been removed. The address has to be known in advance, also its language. */
export const setUninstallPage = async () => chrome.runtime.setUninstallURL(await pageOf("/uninstall"));
