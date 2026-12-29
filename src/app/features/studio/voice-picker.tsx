import { useTranslations } from "use-intl";
import { useRef, useState } from "react";
import { card, secondaryButton } from "@/components/styles";
import { api, type Voice } from "@/lib/api";
import { playAlone } from "@/lib/audio";
import { loadFile } from "@/lib/files";
import { OwnVoices } from "./own-voices";
import { ReadyVoices } from "./ready-voices";
import type { VoiceChoice } from "./sample-button";
import { VOICES_PANEL, type VoiceTab } from "./voice-tabs";

type Props = {
  tab: VoiceTab;
  voices: Voice[] | undefined;
  hasFailed: boolean;
  selectedId: string | undefined;
  onSelect: (voice: Voice) => void;
  /** With a sample that is already chosen, or without one to record it. */
  onAdd: (sample?: File) => void;
  onDelete: (voice: Voice) => void;
  canTrain: (voice: Voice) => boolean;
  onTrain: (voice: Voice) => void;
  onRetry: () => void;
};

export function VoicePicker({ tab, voices, hasFailed, selectedId, onSelect, onAdd, onDelete, canTrain, onTrain, onRetry }: Props) {
  const t = useTranslations("studio");
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement>(null);

  async function toggleSample(id: string) {
    const player = audio.current!;
    if (playingId === id) {
      player.pause();
      return;
    }
    setPlayingId(id);
    try {
      const sample = await loadFile(api.samplePath(id));
      // The other tab may have been opened meanwhile.
      if (audio.current !== player) return;
      player.src = sample;
      playAlone(player);
    } catch {
      setPlayingId(null);
    }
  }

  const choice: VoiceChoice = { selectedId, onSelect, playingId, onToggleSample: (id) => void toggleSample(id) };
  const failure = hasFailed && !voices && (
    <div className="grid justify-items-start gap-3">
      <p className="text-muted">{t("loadFailed")}</p>
      <button type="button" onClick={onRetry} className={secondaryButton}>
        {t("retry")}
      </button>
    </div>
  );

  return (
    <section aria-label={t("voices")} className={`${card} p-4 lg:p-5`}>
      {/* As tall in both tabs, so that nothing below moves on a wide screen. */}
      <div id={VOICES_PANEL} role="tabpanel" aria-label={t(tab === "ready" ? "textToSpeech" : "voiceCloning")} className="flow-root lg:h-[26.5rem]">
        {tab === "ready" ? (
          <ReadyVoices voices={voices?.filter((voice) => voice.isPreset)} failure={failure} choice={choice} />
        ) : (
          <OwnVoices
            voices={voices?.filter((voice) => !voice.isPreset)}
            failure={failure}
            choice={choice}
            onAdd={onAdd}
            onDelete={onDelete}
            canTrain={canTrain}
            onTrain={onTrain}
          />
        )}
      </div>
      <audio ref={audio} onPause={() => setPlayingId(null)} hidden />
    </section>
  );
}
