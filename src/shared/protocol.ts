/** Everything the parts of the extension say to each other. Only the background worker talks to the website. */

export type View = "tab" | "panel";

export type FileData = { name: string; type: string; base64: string };

export type ApiCall = {
  type: "api";
  method: "GET" | "POST" | "PUT" | "DELETE";
  path: string;
  body?: object;
  /** Sends the body as a form with this file in the field "recording". */
  file?: FileData;
};

/** What the person has not finished yet. It survives closing the extension and moving between the tab and the panel. */
export type Draft = {
  text: string;
  /** The saved text that is being changed. */
  textId?: string;
  voiceId?: string;
  /** Empty while the voice speaks its own language. */
  language: string;
  projectId?: string;
};

export type StartState = { locale: string; draft: Draft | null };

/** From the tab and the side panel to the worker. */
export type AppRequest =
  | ApiCall
  | { type: "file"; path: string }
  /** Without the choice of an account Google opens no window when it knows the person and has asked them before. */
  | { type: "sign-in"; canChooseAccount: boolean }
  | { type: "start" }
  | { type: "save-draft"; draft: Draft }
  | { type: "save-locale"; locale: string }
  | { type: "switch-view"; to: View; windowId: number }
  | { type: "allow-microphone" }
  | { type: "open-payment"; orderId: string; url: string; windowId: number };

/** From content scripts to the worker. A web page cannot be trusted, so they may ask for very little. */
export type ContentRequest =
  | { type: "site-changed" }
  | { type: "payment-returned"; isUnpaid: boolean }
  | { type: "send-to-new-project"; name: string; text: string };

export type Reply = { ok: true; data: unknown } | { ok: false; code: string };

/** From the worker to the tab and the side panel. */
export type AppEvent =
  | { type: "changed" }
  | { type: "close-panel" }
  /** The payment page is closed. It is not known yet whether the order is paid. */
  | { type: "payment-left"; orderId: string; isUnpaid: boolean };

export type NameForm = { title: string; label: string; placeholder: string; create: string; cancel: string };

/** From the worker to the content script of a web page. */
export type PageCommand =
  | { type: "toast"; tone: "done" | "error"; title: string; dir: "ltr" | "rtl" }
  | { type: "ask-project-name"; form: NameForm; text: string; dir: "ltr" | "rtl" };

/** An expected failure. The code selects the text in the section "errors" of messages. */
export class ApiError extends Error {
  readonly code: string;

  constructor(code: string) {
    super(code);
    this.code = code;
  }
}
