/** Starts one player and stops all others, so that voices never talk over each other. */
export function playAlone(audio: HTMLAudioElement) {
  for (const other of document.querySelectorAll("audio")) {
    if (other !== audio) other.pause();
  }
  void audio.play();
}

export function formatTime(seconds: number): string {
  const whole = Number.isFinite(seconds) ? Math.floor(seconds) : 0;
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}
