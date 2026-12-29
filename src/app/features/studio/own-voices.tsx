import { useTranslations } from "use-intl";
import { useState, type DragEvent, type ReactNode } from "react";
import { Icon } from "@/components/icons";
import { iconButton } from "@/components/styles";
import { Voiceprint } from "@/components/voiceprint";
import { SAMPLE_TYPES } from "@/lib/audio";
import type { Voice } from "@/lib/api";
import { useLanguageNames } from "@/lib/use-language-names";
import { SampleButton, type VoiceChoice } from "./sample-button";

type Props = {
  voices: Voice[] | undefined;
  failure: ReactNode;
  choice: VoiceChoice;
  onAdd: (sample?: File) => void;
  onDelete: (voice: Voice) => void;
  canTrain: (voice: Voice) => boolean;
  onTrain: (voice: Voice) => void;
};

const tile = "group relative z-1 h-28 min-w-0 rounded-xl border p-3 text-start transition-colors";

export function OwnVoices({ voices, failure, choice, onAdd, onDelete, canTrain, onTrain }: Props) {
  const t = useTranslations("studio");
  const tTraining = useTranslations("training");
  const tVoice = useTranslations("newVoice");
  const { nameOf } = useLanguageNames();
  const [isOver, setIsOver] = useState(false);

  function drop(event: DragEvent) {
    event.preventDefault();
    setIsOver(false);
    const file = event.dataTransfer.files[0];
    if (file) onAdd(file);
  }

  return (
    <div className="@container -m-1 max-h-[27rem] overflow-y-auto p-1 [scrollbar-width:thin] lg:h-[27rem]">
      {/* A file can be dropped anywhere here, also on the voices. */}
      <div
        onDragOver={(event) => {
          // Without this the browser opens the file instead of the page.
          event.preventDefault();
          setIsOver(true);
        }}
        onDragLeave={() => setIsOver(false)}
        onDrop={drop}
        className={`relative flex min-h-full flex-col rounded-xl border border-dashed p-3 transition-colors has-[label[data-upload]:hover]:border-accent has-[input[type=file]:focus-visible]:outline-2 has-[input[type=file]:focus-visible]:outline-accent @min-[26rem]:p-4.5 ${isOver ? "border-accent bg-accent-soft" : "border-muted/60"}`}
      >
        <div className="grid grid-cols-2 gap-3 @min-[26rem]:grid-cols-3">
          <button
            type="button"
            onClick={() => onAdd()}
            className={`${tile} flex flex-col items-center justify-center gap-1.5 border-transparent bg-accent px-1.5! @min-[20rem]:gap-2 text-center! text-on-accent hover:bg-accent/85`}
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-on-accent/15 @min-[20rem]:size-11 ring-1 ring-on-accent/40">
              <Icon name="microphone" className="size-6" />
            </span>
            <span className="text-[15px] leading-tight font-medium text-balance @min-[20rem]:text-base">{t("recordYours")}</span>
          </button>

          {voices?.map((voice) => (
            <div
              key={voice.id}
              className={`${tile} border-line bg-surface hover:border-accent has-checked:border-accent has-checked:bg-accent-soft has-focus-visible:outline-2 has-focus-visible:outline-accent`}
            >
              <label className="absolute inset-0 flex flex-col justify-end p-3">
                <input
                  type="radio"
                  name="voice"
                  checked={voice.id === choice.selectedId}
                  onChange={() => choice.onSelect(voice)}
                  className="sr-only"
                />
                <span className="truncate font-medium">{voice.name}</span>
                <span className="truncate text-sm text-muted">
                  {nameOf(voice.language)}
                  {voice.isTrained && ` · ${tTraining("trained")}`}
                </span>
              </label>
              <div className="flex items-center gap-2">
                <SampleButton voice={voice} choice={choice} />
                {canTrain(voice) ? (
                  // Two buttons leave no room for the picture.
                  <>
                    <span className="flex-1" />
                    <button
                      type="button"
                      onClick={() => onTrain(voice)}
                      aria-label={tTraining("open", { name: voice.name })}
                      title={tTraining("title")}
                      className={`${iconButton} relative -me-2 size-8`}
                    >
                      <Icon name="train" className="size-4" />
                    </button>
                  </>
                ) : (
                  <Voiceprint seed={voice.id} className="pointer-events-none h-6 min-w-0 flex-1 text-accent @max-[20rem]:invisible" />
                )}
                <button
                  type="button"
                  onClick={() => onDelete(voice)}
                  aria-label={t("deleteVoice", { name: voice.name })}
                  className={`${iconButton} relative -me-1 size-8`}
                >
                  <Icon name="trash" className="size-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
        {failure && <div className="relative z-1 mt-3">{failure}</div>}

        {/* The whole area opens the list of files, the voices lie above it. */}
        <label data-upload className="flex min-h-52 flex-1 cursor-pointer flex-col items-center justify-center gap-1.5 py-4 text-center after:absolute after:inset-0">
          <span className="mb-1 flex size-11 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
            <Icon name="upload" />
          </span>
          <span className="font-medium">{t("uploadVoice")}</span>
          <span className="text-[15px] text-balance">{t("dropFile")}</span>
          <span className="text-[13px] leading-snug text-balance text-muted">{tVoice("uploadHint")}</span>
          <input
            type="file"
            accept={SAMPLE_TYPES}
            aria-label={t("uploadVoice")}
            onChange={({ target }) => {
              const file = target.files?.[0];
              // The same file can be chosen again after it has been changed.
              target.value = "";
              if (file) onAdd(file);
            }}
            className="sr-only"
          />
        </label>
      </div>
    </div>
  );
}
