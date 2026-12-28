import { useEffect, useRef, useState } from "react";
import { view } from "@/lib/view";
import { ask } from "@/lib/worker";
import type { StartCapture } from "./capture";

type Status = "idle" | "requesting" | "recording" | "denied" | "asking";

/** Chrome does not show its question about the microphone in the side panel, so it is asked in a tab. */
async function isQuestionNeeded() {
  if (view !== "panel") return false;
  const { state } = await navigator.permissions.query({ name: "microphone" });
  return state === "prompt";
}

export function useRecorder(capture: StartCapture, onReady: (recording: File, seconds: number) => void) {
  const [status, setStatus] = useState<Status>("idle");
  const [seconds, setSeconds] = useState(0);
  const [level, setLevel] = useState(0);
  const current = useRef<ReturnType<StartCapture> | null>(null);
  /** Counts the attempts. One that was cancelled while the permission was looked up must not start. */
  const attempt = useRef(0);

  // Leaving the page or closing the dialog must release the microphone.
  useEffect(
    () => () => {
      attempt.current++;
      current.current?.dispose();
      current.current = null;
    },
    [],
  );

  function cancel() {
    attempt.current++;
    current.current?.dispose();
    current.current = null;
    setStatus("idle");
  }

  async function start(gain: number) {
    if (current.current) return;
    const number = ++attempt.current;
    setStatus("requesting");
    setSeconds(0);
    setLevel(0);
    const isAsked = await isQuestionNeeded();
    if (number !== attempt.current) return;
    if (isAsked) {
      setStatus("asking");
      await ask({ type: "allow-microphone" });
      return;
    }
    current.current = capture(
      {
        started: () => setStatus("recording"),
        progress: (time, volume) => {
          setSeconds(time);
          setLevel(volume);
        },
        denied: () => {
          current.current = null;
          setStatus("denied");
        },
        ready: (file, time) => {
          current.current = null;
          setStatus("idle");
          onReady(file, time);
        },
      },
      gain,
    );
  }

  return {
    status,
    seconds,
    level,
    start,
    cancel,
    stop: () => current.current?.finish(),
    setGain: (gain: number) => current.current?.setGain(gain),
  };
}
