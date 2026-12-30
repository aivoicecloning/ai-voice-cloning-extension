import { useLocale, useTranslations } from "use-intl";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Dialog } from "@/components/dialog";
import { Icon } from "@/components/icons";
import { ListSelect } from "@/components/list-select";
import { field, primaryButton, secondaryButton } from "@/components/styles";
import { PersonalDataCheckbox } from "@/features/session/personal-data";
import { useSession } from "@/features/session/session";
import { SignInDialog } from "@/features/session/sign-in-dialog";
import { api, type Voice } from "@/lib/api";
import { useErrorText } from "@/lib/use-error-text";
import { useLanguageNames } from "@/lib/use-language-names";
import { formatTime, SAMPLE_TYPES } from "@/lib/audio";
import { browserCapture, MAX_SECONDS } from "./capture";
import { useDenoise } from "./use-denoise";
import { MAX_GAIN, useMicrophoneGain } from "./use-microphone-gain";
import { useRecorder } from "./use-recorder";
import { VoiceConsent } from "./voice-consent";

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
  const { isSignedIn } = useSession();
  const { nameOf, sort } = useLanguageNames();
  const [source, setSource] = useState<(typeof SOURCES)[number]>(sample ? "upload" : "record");
  const [recording, setOriginal] = useState(sample);
  const noise = useDenoise(recording);
  const [gain, setGain] = useMicrophoneGain();
  const [name, setName] = useState(sample ? nameFrom(sample) : "");
  const [language, setLanguage] = useState(() => (languages.includes(locale) ? locale : (sort(languages)[0] ?? "")));
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  /** What a guest was about to do. */
  const [signInFor, setSignInFor] = useState<"recording" | "saving">();
  const formRef = useRef<HTMLFormElement>(null);

  const isTooLarge = recording !== undefined && recording.size > MAX_FILE_BYTES;

  function setRecording(file?: File) {
    noise.reset();
    setOriginal(file);
  }

  const recorder = useRecorder(browserCapture, (file, seconds) => {
    if (seconds < MIN_SECONDS) setError(t("tooShort", { seconds: MIN_SECONDS }));
    else setRecording(file);
  });

  function changeSource(next: typeof source) {
    recorder.cancel();
    setSource(next);
    setRecording(undefined);
    setError("");
  }

  function startRecording() {
    if (!isSignedIn) return setSignInFor("recording");
    setRecording(undefined);
    setError("");
    void recorder.start(gain);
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
    if (!noise.selected || isTooLarge || isSaving) return;
    // A voice belongs to an account. What has been chosen stays in the window.
    if (!isSignedIn) return setSignInFor("saving");
    const form = new FormData(event.currentTarget);
    setIsSaving(true);
    setError("");
    try {
      const voice = await api.createVoice({
        name,
        language,
        consentConfirmed: form.has("consent"),
        recording: noise.selected,
      });
      onCreated(voice);
    } catch (reason) {
      setError(errorText(reason));
      setIsSaving(false);
    }
  }

  /** The microphone waits for another press: the person has not begun to read yet. */
  function proceed() {
    setSignInFor(undefined);
    if (signInFor === "saving") formRef.current?.requestSubmit();
  }

  return (
    <>
      <Dialog title={t("title")} onClose={onClose} className="w-[min(36rem,calc(100vw-2rem))]">
        <form ref={formRef} onSubmit={save} className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-5">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-bg p-1">
            {SOURCES.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={source === value}
                disabled={isSaving}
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
              <label className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px]">
                {t("microphoneVolume")}
                <input
                  type="range"
                  min={1}
                  max={MAX_GAIN}
                  step={0.5}
                  value={gain}
                  onChange={({ target }) => {
                    const next = Number(target.value);
                    setGain(next);
                    recorder.setGain(next);
                  }}
                  aria-valuetext={`${gain}×`}
                  className="min-w-32 flex-1 accent-accent"
                />
                <bdi className="w-10 text-end tabular-nums">{gain}×</bdi>
              </label>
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
                <button type="button" disabled={isSaving || recorder.status === "requesting"} onClick={startRecording} className={recording ? secondaryButton : primaryButton}>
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
                <input type="file" disabled={isSaving} accept={SAMPLE_TYPES} onChange={chooseFile} className="sr-only" />
              </label>
            </div>
          )}

          {recording && !isTooLarge && (
            <div className="grid gap-3">
              <div role="group" aria-label={t("recorded")} className="grid grid-cols-2 gap-1 rounded-xl bg-bg p-1">
                {(["original", "denoised"] as const).map((version) => (
                  <button
                    key={version}
                    type="button"
                    disabled={isSaving}
                    aria-pressed={noise.enabled === (version === "denoised")}
                    onClick={() => { noise.select(version === "denoised"); setError(""); }}
                    className="min-h-10 rounded-lg px-2 text-muted aria-pressed:bg-surface aria-pressed:font-medium aria-pressed:text-ink aria-pressed:shadow-sm"
                  >
                    {t(version)}
                  </button>
                ))}
              </div>
              {noise.pending && <p role="status" className="text-center text-sm text-muted">{t("denoising")}</p>}
              {noise.failed && <p role="alert" className="text-sm text-record">{t("denoiseFailed")}</p>}
              {noise.selected && <Preview recording={noise.selected} label={t("recorded")} />}
            </div>
          )}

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

          <VoiceConsent />
          <PersonalDataCheckbox />

          <p role="alert" className="text-record empty:hidden">
            {recorder.status === "denied"
              ? t("microphoneDenied")
              : recorder.status === "asking"
                ? tExtension("allowMicrophone")
                : isTooLarge
                  ? t("fileTooLarge")
                  : error}
          </p>

          <button type="submit" disabled={!noise.selected || isTooLarge || isSaving} className={primaryButton}>
            {isSaving ? t("saving") : t("save")}
          </button>
        </form>
      </Dialog>
      {/* Not inside of the other window: closing this one would close both. */}
      {signInFor && (
        <SignInDialog title={t("signInFirst")} onSignedIn={proceed} onClose={() => setSignInFor(undefined)} />
      )}
    </>
  );
}

function Preview({ recording, label }: { recording: File; label: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(recording);
    if (audio.current) audio.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [recording]);
  return <audio ref={audio} controls aria-label={label} className="w-full" />;
}
