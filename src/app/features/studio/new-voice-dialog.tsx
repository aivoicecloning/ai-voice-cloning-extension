import { useLocale, useTranslations } from "use-intl";
import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { Dialog } from "@/components/dialog";
import { Icon } from "@/components/icons";
import { ListSelect } from "@/components/list-select";
import { field, primaryButton, secondaryButton } from "@/components/styles";
import { useSession } from "@/features/session/session";
import { api, type Voice } from "@/lib/api";
import { useErrorText } from "@/lib/use-error-text";
import { useLanguageNames } from "@/lib/use-language-names";
import { formatTime, SAMPLE_TYPES } from "@/lib/audio";
import { MAX_SECONDS, useRecorder } from "./use-recorder";

const MIN_SECONDS = 5;
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const NAME_LENGTH = 60;
const SOURCES = ["record", "upload"] as const;

type Props = {
  /** A file that has been chosen before the window was opened. */
  sample: File | undefined;
  languages: string[];
  onCreated: (voice: Voice) => void;
  onClose: () => void;
};

const nameFrom = (file: File) => file.name.replace(/\.\w+$/, "").slice(0, NAME_LENGTH);

export function NewVoiceDialog({ sample, languages, onCreated, onClose }: Props) {
  const t = useTranslations("newVoice");
  const tExtension = useTranslations("extension");
  const locale = useLocale();
  const errorText = useErrorText();
  const { ensure } = useSession();
  const { nameOf, sort } = useLanguageNames();
  const [source, setSource] = useState<(typeof SOURCES)[number]>(sample ? "upload" : "record");
  const [recording, setRecording] = useState(sample);
  const [name, setName] = useState(sample ? nameFrom(sample) : "");
  const [language, setLanguage] = useState(() => (languages.includes(locale) ? locale : (sort(languages)[0] ?? "")));
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  const isTooLarge = recording !== undefined && recording.size > MAX_FILE_BYTES;

  const recorder = useRecorder((file, seconds) => {
    if (seconds < MIN_SECONDS) setError(t("tooShort", { seconds: MIN_SECONDS }));
    else setRecording(file);
  });

  function changeSource(next: typeof source) {
    recorder.stop();
    setSource(next);
    setRecording(undefined);
    setError("");
  }

  function startRecording() {
    setRecording(undefined);
    setError("");
    void recorder.start();
  }

  function chooseFile({ target }: ChangeEvent<HTMLInputElement>) {
    const file = target.files?.[0];
    if (!file) return;
    setRecording(file);
    setName((current) => current || nameFrom(file));
    setError("");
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
        name,
        language,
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
      <form onSubmit={save} className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-5">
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
            <p className="text-lg font-semibold text-balance">{t("recordHint")}</p>
            <blockquote className="rounded-2xl border-2 border-accent bg-accent-soft p-4 text-lg leading-relaxed font-medium text-accent sm:p-5 sm:text-xl">
              {t("script")}
            </blockquote>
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
              <button type="button" onClick={startRecording} className={recording ? secondaryButton : primaryButton}>
                <Icon name="microphone" />
                {recording ? t("again") : t("start")}
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-[15px] text-muted">{t("uploadHint")}</p>
            <label className={`${secondaryButton} focus-within:outline-2 focus-within:outline-accent`}>
              <Icon name="upload" />
              <span className="truncate">{recording?.name ?? t("chooseFile")}</span>
              <input type="file" accept={SAMPLE_TYPES} onChange={chooseFile} className="sr-only" />
            </label>
          </div>
        )}

        {recording && !isTooLarge && <Preview recording={recording} label={t("recorded")} />}

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1.5 text-[15px]">
            {t("name")}
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              maxLength={NAME_LENGTH}
              placeholder={t("namePlaceholder")}
              className={field}
            />
          </label>
          <div className="grid gap-1.5 text-[15px]">
            {t("language")}
            <ListSelect
              label={t("language")}
              value={language}
              onChange={setLanguage}
              options={sort(languages).map((code) => ({ value: code, name: nameOf(code) }))}
              className={field}
            />
          </div>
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
              : isTooLarge
                ? t("fileTooLarge")
                : error}
        </p>

        <button type="submit" disabled={!recording || isTooLarge || isSaving} className={primaryButton}>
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
