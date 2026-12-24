/** What a sample of a voice can be. Browsers also record sound as a video file without a picture. */
export const SAMPLE_TYPES = "audio/*,video/webm,video/mp4";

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
