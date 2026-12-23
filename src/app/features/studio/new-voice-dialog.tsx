import { useLocale, useTranslations } from "use-intl";
import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { Dialog } from "@/components/dialog";
import { Icon } from "@/components/icons";
import { field, primaryButton, secondaryButton } from "@/components/styles";
import { useSession } from "@/features/session/session";
import { api, type Voice } from "@/lib/api";
import { useErrorText } from "@/lib/use-error-text";
import { useLanguageNames } from "@/lib/use-language-names";
import { formatTime } from "@/lib/audio";
import { MAX_SECONDS, useRecorder } from "./use-recorder";

const MIN_SECONDS = 5;
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const SOURCES = ["record", "upload"] as const;

type Props = { languages: string[]; onCreated: (voice: Voice) => void; onClose: () => void };

export function NewVoiceDialog({ languages, onCreated, onClose }: Props) {
  const t = useTranslations("newVoice");
  const tExtension = useTranslations("extension");
  const locale = useLocale();
  const errorText = useErrorText();
  const { ensure } = useSession();
  const { nameOf, sort } = useLanguageNames();
  const [source, setSource] = useState<(typeof SOURCES)[number]>("record");
  const [recording, setRecording] = useState<File | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  const recorder = useRecorder((file, seconds) => {
    if (seconds < MIN_SECONDS) setError(t("tooShort", { seconds: MIN_SECONDS }));
    else setRecording(file);
  });

  function changeSource(next: typeof source) {
    recorder.stop();
    setSource(next);
    setRecording(null);
    setError("");
  }

  function startRecording() {
    setRecording(null);
    setError("");
    void recorder.start();
  }

  function chooseFile({ target }: ChangeEvent<HTMLInputElement>) {
    const file = target.files?.[0] ?? null;
    const isTooLarge = file !== null && file.size > MAX_FILE_BYTES;
    setError(isTooLarge ? t("fileTooLarge") : "");
    setRecording(isTooLarge ? null : file);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!recording) return;
    const form = new FormData(event.currentTarget);
    setIsSaving(true);
    setError("");
    try {
      await ensure();
      const voice = await api.createVoice({
        name: String(form.get("name")),
        language: String(form.get("language")),
        transcript: String(form.get("transcript")),
        consentConfirmed: form.has("consent"),
        recording,
      });
      onCreated(voice);
    } catch (reason) {
      setError(errorText(reason));
      setIsSaving(false);
    }
  }

  return (
    <Dialog title={t("title")} onClose={onClose} className="w-[min(36rem,calc(100vw-2rem))]">
      <form onSubmit={save} className="mt-5 grid gap-5">
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-bg p-1">
          {SOURCES.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={source === value}
              onClick={() => changeSource(value)}
              className="min-h-10 rounded-lg text-muted transition-colors aria-pressed:bg-surface aria-pressed:font-medium aria-pressed:text-ink aria-pressed:shadow-sm"
            >
              {t(value)}
            </button>
          ))}
        </div>

        {source === "record" ? (
          <div className="grid gap-4">
            <p className="text-[15px] text-muted">{t("recordHint")}</p>
            <blockquote className="border-s-2 border-accent ps-4 text-lg leading-relaxed">{t("script")}</blockquote>
            {recorder.status === "recording" ? (
              <button
                type="button"
                onClick={recorder.stop}
                className="relative flex min-h-12 items-center justify-center gap-3 overflow-hidden rounded-xl bg-record font-medium text-on-record"
              >
                <span
                  aria-hidden
                  className="absolute inset-y-0 start-0 bg-current opacity-20 transition-[width] duration-100"
                  style={{ width: `${recorder.level * 100}%` }}
                />
                {t("stop")}
                <span className="tabular-nums">
                  {formatTime(recorder.seconds)} / {formatTime(MAX_SECONDS)}
                </span>
              </button>
            ) : (
              <button type="button" onClick={startRecording} className={secondaryButton}>
                <Icon name="microphone" className="size-5 text-record" />
                {recording ? t("again") : t("start")}
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-3">
            <p className="text-[15px] text-muted">{t("uploadHint")}</p>
            <label className={`${secondaryButton} focus-within:outline-2 focus-within:outline-accent`}>
              <Icon name="upload" />
              <span className="truncate">{recording?.name ?? t("chooseFile")}</span>
              <input type="file" accept="audio/*,video/webm,video/mp4" onChange={chooseFile} className="sr-only" />
            </label>
          </div>
        )}

        {recording && <Preview recording={recording} label={t("recorded")} />}

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1.5 text-[15px]">
            {t("name")}
            <input name="name" required maxLength={60} placeholder={t("namePlaceholder")} className={field} />
          </label>
          <label className="grid gap-1.5 text-[15px]">
            {t("language")}
            <select name="language" defaultValue={languages.includes(locale) ? locale : undefined} className={field}>
              {sort(languages).map((code) => (
                <option key={code} value={code}>
                  {nameOf(code)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="grid gap-1.5 text-[15px]">
          {t("transcript")}
          <textarea name="transcript" dir="auto" rows={2} maxLength={1000} className={`${field} py-2`} />
          <span className="text-sm text-muted">{t("transcriptHint")}</span>
        </label>

        <label className="flex gap-3 text-[15px]">
          <input name="consent" type="checkbox" required className="mt-1 size-4 shrink-0 accent-accent" />
          {t("consent")}
        </label>

        <p role="alert" className="text-record empty:hidden">
          {recorder.status === "denied"
            ? t("microphoneDenied")
            : recorder.status === "asking"
              ? tExtension("allowMicrophone")
              : error}
        </p>

        <button type="submit" disabled={!recording || isSaving} className={primaryButton}>
          {isSaving ? t("saving") : t("save")}
        </button>
      </form>
    </Dialog>
  );
}

function Preview({ recording, label }: { recording: File; label: string }) {
  const url = useMemo(() => URL.createObjectURL(recording), [recording]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return <audio controls src={url} aria-label={label} className="w-full" />;
}
