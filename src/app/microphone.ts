import { directionOf, toLocale } from "@/shared/locales";
import { loadMessages } from "@/shared/messages";
import type { StartState } from "@/shared/protocol";
import { ask } from "./lib/worker";
import "./app.css";

/** Chrome does not ask about the microphone in the side panel. The answer given here is valid there as well. */
const { locale: saved } = await ask<StartState>({ type: "start" });
const locale = toLocale(saved);
document.documentElement.lang = locale;
document.documentElement.dir = directionOf(locale);

try {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  stream.getTracks().forEach((track) => track.stop());
  window.close();
} catch {
  const { newVoice } = await loadMessages(locale);
  document.getElementById("root")!.textContent = newVoice.microphoneDenied;
}
