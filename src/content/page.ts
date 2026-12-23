import type { ContentRequest, NameForm, PageCommand } from "../shared/protocol";
import styles from "./page.css?inline";

/** Added to a web page only after the person has chosen the extension in its menu. Talks only to the worker. */
const TOAST_MS = 5000;

declare global {
  interface Window {
    voiceCloningIsReady?: boolean;
  }
}

let host: HTMLElement | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;

function close() {
  clearTimeout(timer);
  host?.remove();
  host = undefined;
}

/** The shadow keeps styles of the page and of the extension apart. */
function open(dir: string, ...content: Node[]) {
  close();
  host = document.createElement("div");
  host.style.cssText = "all: initial; position: fixed; inset: auto 0 0 auto; z-index: 2147483647";
  const style = document.createElement("style");
  style.textContent = styles;
  const box = element("div", "box", ...content);
  box.dir = dir;
  const root = host.attachShadow({ mode: "closed" });
  root.append(style, box);
  // Shortcuts of the page must not react to typing in the form.
  for (const event of ["keydown", "keyup", "keypress"]) host.addEventListener(event, (e) => e.stopPropagation());
  document.documentElement.append(host);
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, ...content: (Node | string)[]) {
  const created = document.createElement(tag);
  created.className = className;
  created.append(...content);
  return created;
}

function showToast({ tone, title, dir }: Extract<PageCommand, { type: "toast" }>) {
  const text = element("div", "text", element("p", "title", title));
  const toast = element("div", `toast ${tone}`, element("span", "mark"), text);
  toast.setAttribute("role", tone === "error" ? "alert" : "status");
  open(dir, toast);
  timer = setTimeout(close, TOAST_MS);
}

function askProjectName(form: NameForm, text: string, dir: string) {
  const input = element("input", "input");
  input.placeholder = form.placeholder;
  input.maxLength = 60;
  input.required = true;
  const cancel = element("button", "button", form.cancel);
  cancel.type = "button";
  cancel.onclick = close;
  const create = element("button", "button primary", form.create);

  const node = element(
    "form",
    "form",
    element("p", "title", form.title),
    element("label", "label", form.label, input),
    element("div", "buttons", cancel, create),
  );
  node.onsubmit = (event) => {
    event.preventDefault();
    const name = input.value.trim();
    if (!name) return;
    close();
    void chrome.runtime.sendMessage({ type: "send-to-new-project", name, text } satisfies ContentRequest);
  };
  node.onkeydown = (event) => {
    if (event.key === "Escape") close();
  };
  open(dir, node);
  input.focus();
}

// The script is added again on every click in the menu, but has to listen once.
if (!window.voiceCloningIsReady) {
  window.voiceCloningIsReady = true;
  chrome.runtime.onMessage.addListener((command: PageCommand) => {
    if (command.type === "toast") showToast(command);
    else askProjectName(command.form, command.text, command.dir);
  });
}
