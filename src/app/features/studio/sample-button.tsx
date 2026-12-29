import { useTranslations } from "use-intl";
import { Icon } from "@/components/icons";
import type { Voice } from "@/lib/api";

/** What both tabs need to show a voice that can be chosen and listened to. */
export type VoiceChoice = {
  selectedId: string | undefined;
  onSelect: (voice: Voice) => void;
  playingId: string | null;
  onToggleSample: (id: string) => void;
};

export function SampleButton({ voice, choice: { playingId, onToggleSample } }: { voice: Voice; choice: VoiceChoice }) {
  const t = useTranslations("studio");
  const isPlaying = playingId === voice.id;
  return (
    <button
      type="button"
      onClick={() => onToggleSample(voice.id)}
      aria-label={t(isPlaying ? "stopSample" : "playSample", { name: voice.name })}
      className="relative flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent transition-colors group-has-checked:bg-accent group-has-checked:text-on-accent hover:bg-accent hover:text-on-accent"
    >
      <Icon name={isPlaying ? "pause" : "play"} className="size-4" />
    </button>
  );
}
