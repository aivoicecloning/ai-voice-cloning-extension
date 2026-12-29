import { ApiError, type AppRequest, type ContentRequest, type Reply, type StartState } from "../shared/protocol";
import { callApi, loadFile } from "./api";
import { signIn } from "./auth";
import { rebuildMenu, refreshProjects } from "./menu";
import { onPaymentReturn, onTabClose, openPayment } from "./payment";
import { onMenuClick, sendToNewProject } from "./send-text";
import { getDraft, getLocale, saveDraft, saveSettings } from "./settings";
import { openWelcome, setUninstallPage } from "./site-pages";
import { applyView, notifyApp, onIconClick, switchView } from "./view";

type Sender = chrome.runtime.MessageSender;

/** The menu keeps its last projects when the website cannot be reached. */
const refreshQuietly = () => refreshProjects().catch(() => {});

function setUp() {
  void applyView();
  void rebuildMenu();
  void refreshQuietly();
  void setUninstallPage();
}

chrome.runtime.onInstalled.addListener(({ reason }) => {
  setUp();
  if (reason === "install") void openWelcome();
});
chrome.runtime.onStartup.addListener(setUp);
chrome.action.onClicked.addListener((tab) => void onIconClick(tab.windowId));
chrome.contextMenus.onClicked.addListener((info, tab) => void onMenuClick(info, tab));
chrome.tabs.onRemoved.addListener((tabId) => void onTabClose(tabId));

chrome.runtime.onMessage.addListener((message: AppRequest | ContentRequest, sender, respond) => {
  const isApp = sender.origin === location.origin;
  const work = isApp ? handleApp(message as AppRequest) : handleContent(message as ContentRequest, sender);
  work.then(
    (data) => respond({ ok: true, data: data ?? null } satisfies Reply),
    (error: unknown) => {
      if (!(error instanceof ApiError)) console.error(error);
      respond({ ok: false, code: error instanceof ApiError ? error.code : "unknown" } satisfies Reply);
    },
  );
  return true;
});

async function handleApp(request: AppRequest): Promise<unknown> {
  switch (request.type) {
    case "switch-view":
      return switchView(request.to, request.windowId);
    case "api": {
      const data = await callApi(request);
      const changesMenu = request.method !== "GET" && /^(projects(\/[^/]+)?|session.*)$/.test(request.path);
      if (changesMenu) await refreshQuietly();
      return data;
    }
    case "file":
      return loadFile(request.path);
    case "sign-in": {
      const session = await signIn(request.canChooseAccount);
      await refreshQuietly();
      return session;
    }
    case "start":
      return { locale: await getLocale(), draft: await getDraft() } satisfies StartState;
    case "save-draft":
      return saveDraft(request.draft);
    case "save-locale":
      await saveSettings({ locale: request.locale });
      await setUninstallPage();
      return rebuildMenu();
    case "allow-microphone":
      return chrome.tabs.create({ url: "microphone.html" }).then(() => null);
    case "open-payment":
      return openPayment(request);
  }
}

async function handleContent(request: ContentRequest, sender: Sender): Promise<unknown> {
  switch (request.type) {
    case "site-changed":
      await refreshQuietly();
      return notifyApp({ type: "changed" });
    case "payment-returned":
      return onPaymentReturn(sender.tab!.id!, request.isUnpaid);
    case "send-to-new-project":
      return sendToNewProject(sender.tab!.id!, request.name, request.text);
  }
}
