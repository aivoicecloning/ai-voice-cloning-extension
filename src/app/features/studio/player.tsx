import { useTranslations } from "use-intl";
import { useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { formatTime, playAlone } from "@/lib/audio";
import { loadFile } from "@/lib/files";
import { useErrorText } from "@/lib/use-error-text";

/** The recording is loaded at the first press, because it comes through the worker as a whole. */
export function Player({ path }: { path: string }) {
  const t = useTranslations("studio");
  const audio = useRef<HTMLAudioElement>(null);
  const errorText = useErrorText();
  const [error, setError] = useState<unknown>();
  const [isPlaying, setIsPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);

  async function toggle() {
    const player = audio.current!;
    if (isPlaying) {
      player.pause();
      return;
    }
    setError(undefined);
    try {
      if (!player.src) player.src = await loadFile(path);
      playAlone(player);
    } catch (reason) {
      setError(reason);
    }
  }

  return (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <audio
        ref={audio}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
        onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={t(isPlaying ? "pause" : "play")}
        className="flex size-11 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent transition-colors hover:bg-accent/85"
      >
        <Icon name={isPlaying ? "pause" : "play"} />
      </button>
      <input
        type="range"
        min={0}
        max={duration || 1}
        step={0.1}
        value={time}
        onChange={(event) => {
          audio.current!.currentTime = Number(event.target.value);
        }}
        aria-label={t("position")}
        aria-valuetext={formatTime(time)}
        className="min-w-0 flex-1 accent-accent"
      />
      {error !== undefined && (
        <span role="alert" className="text-sm text-record">
          {errorText(error)}
        </span>
      )}
      <span className="w-10 text-end text-sm text-muted tabular-nums">{duration > 0 && formatTime(isPlaying ? time : duration)}</span>
    </div>
  );
}
