import { useState } from "react";

export const MAX_GAIN = 8;
const KEY = "microphone-gain";

/** How many times louder the microphone is recorded. It is remembered, as the microphone stays the same. */
export function useMicrophoneGain() {
  const [gain, setGain] = useState(() => {
    const saved = Number(localStorage.getItem(KEY));
    return saved >= 1 && saved <= MAX_GAIN ? saved : 1;
  });

  function change(next: number) {
    setGain(next);
    localStorage.setItem(KEY, String(next));
  }

  return [gain, change] as const;
}
