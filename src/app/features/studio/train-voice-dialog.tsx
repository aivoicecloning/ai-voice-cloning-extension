import { useTranslations } from "use-intl";
import { useCallback, useEffect, useEffectEvent, useState, type ChangeEvent, type FormEvent } from "react";
import { Dialog } from "@/components/dialog";
import { Icon } from "@/components/icons";
import { Spinner } from "@/components/spinner";
import { primaryButton, secondaryButton } from "@/components/styles";
import { PersonalDataCheckbox } from "@/features/session/personal-data";
import { api, type Voice, type VoiceTraining } from "@/lib/api";
import { SAMPLE_TYPES } from "@/lib/audio";
import { useLoad } from "@/lib/use-load";
import { useErrorText } from "@/lib/use-error-text";

const MAX_FILE_BYTES = 95 * 1024 * 1024;
const POLL_MS = 15_000;

const isTraining = ({ latest }: VoiceTraining) => latest?.status === "queued" || latest?.status === "running";

type Props = {
  voice: Voice;
  /** The training was started, stopped or completed. */
  onChange: () => void;
  onClose: () => void;
};

/** Teaches an own voice from a long recording. The work goes on when the window is closed. */
export function TrainVoiceDialog({ voice, onChange, onClose }: Props) {
  const t = useTranslations("training");
  const tVoice = useTranslations("newVoice");
  const tStudio = useTranslations("studio");
  const errorText = useErrorText();
  const load = useCallback(() => api.getTraining(voice.id), [voice.id]);
  const { data: training, error: loadError, reload } = useLoad(load);
  const [recording, setRecording] = useState<File>();
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<unknown>();

  const status = training?.latest?.status;
  const isTooLarge = recording !== undefined && recording.size > MAX_FILE_BYTES;

  const isActive = training !== undefined && isTraining(training);

  useEffect(() => {
    if (!isActive) return;
    const timer = setInterval(() => void reload(), POLL_MS);
    return () => clearInterval(timer);
  }, [isActive, reload]);

  const showTrained = useEffectEvent(onChange);
  useEffect(() => {
    if (status === "completed") showTrained();
  }, [status]);

  function chooseFile({ target }: ChangeEvent<HTMLInputElement>) {
    const file = target.files?.[0];
    if (!file) return;
    setRecording(file);
    setError(undefined);
  }

  async function attempt(action: () => Promise<unknown>) {
    setIsSending(true);
    setError(undefined);
    try {
      await action();
      setRecording(undefined);
    } catch (reason) {
      setError(reason);
    }
    // It could have been started on another device, or it has finished meanwhile.
    await reload();
    onChange();
    setIsSending(false);
  }

  function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const consent = new FormData(event.currentTarget).has("consent");
    if (!recording || !consent || isSending || isTooLarge || !training?.isAllowed || isActive) return;
    void attempt(() => api.trainVoice(voice.id, recording, consent));
  }

  const failure = error ?? (status === "failed" ? training?.latest?.errorCode : undefined);

  return (
    <Dialog title={t("title")} onClose={onClose} className="w-[min(36rem,calc(100vw-2rem))]">
      <p className="mt-2 flex flex-wrap items-center gap-2 text-muted">
        <span className="min-w-0 truncate">{voice.name}</span>
        <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-sm text-accent">{t("experimental")}</span>
      </p>

      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-5">
        {status === "completed" && <p role="status">{t("completed")}</p>}

        {!training ? (
          loadError ? (
            <button type="button" onClick={() => void reload()} className={secondaryButton}>
              {tStudio("retry")}
            </button>
          ) : (
            <Spinner />
          )
        ) : isActive ? (
          <>
            <p role="status" className="flex items-center gap-3">
              <Spinner />
              {t("active")}
            </p>
            <button
              type="button"
              disabled={isSending}
              onClick={() => void attempt(() => api.stopTraining(voice.id))}
              className={secondaryButton}
            >
              {t("stop")}
            </button>
          </>
        ) : training.isAllowed ? (
          <form onSubmit={start} className="grid grid-cols-[minmax(0,1fr)] gap-5">
            <p className="text-[15px] text-muted">{t("hint")}</p>
            <label className={`${secondaryButton} focus-within:outline-2 focus-within:outline-accent`}>
              <Icon name="upload" />
              <span className="truncate">{recording?.name ?? tVoice("chooseFile")}</span>
              <input
                type="file"
                accept={SAMPLE_TYPES}
                disabled={isSending}
                onChange={chooseFile}
                className="sr-only"
              />
            </label>
            <label className="flex gap-3 text-[15px]">
              <input type="checkbox" name="consent" required className="mt-1 size-4 shrink-0 accent-accent" />
              {tVoice("consent")}
            </label>
            <PersonalDataCheckbox />
            <button type="submit" disabled={!recording || isTooLarge || isSending} className={primaryButton}>
              {isSending ? t("sending") : t("start")}
            </button>
          </form>
        ) : (
          <p>{errorText(training.unavailableCode ?? "training_unavailable")}</p>
        )}

        <p role="alert" className="text-record empty:hidden">
          {isTooLarge ? t("fileTooLarge") : (failure ?? loadError) ? errorText(failure ?? loadError) : ""}
        </p>
      </div>
    </Dialog>
  );
}
