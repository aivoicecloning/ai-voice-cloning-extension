import { useTranslations } from "use-intl";
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useConfirm } from "@/components/confirm";
import { ListSelect } from "@/components/list-select";
import { Spinner } from "@/components/spinner";
import { card, field, primaryButton } from "@/components/styles";
import { usePaywall } from "@/features/pricing/paywall-provider";
import { useSession } from "@/features/session/session";
import { SignInDialog } from "@/features/session/sign-in-dialog";
import { api, type NewRecording, type Recording, type SavedText, type Voice, type VoiceOrder } from "@/lib/api";
import { useLanguageNames } from "@/lib/use-language-names";
import { useLoad } from "@/lib/use-load";
import { FREE_LIMITS } from "@/shared/config";
import type { Draft } from "@/shared/protocol";
import { CurrentRecording } from "./current-recording";
import { NewVoiceDialog } from "./new-voice-dialog";
import { RecordingList } from "./recording-list";
import { RecordingSearch } from "./recording-search";
import { isOutOfTokens, StudioError } from "./studio-error";
import { TextPanel } from "./text-panel";
import { TrainVoiceDialog } from "./train-voice-dialog";
import { canOpenTraining } from "./training-access";
import { TokenBadge } from "./token-badge";
import { isActive, useRecordings } from "./use-recordings";
import { VoicePicker } from "./voice-picker";
import { VoiceTabs, type VoiceTab } from "./voice-tabs";

/** The project and its text are added when the order is sent: before signing in there are none. */
type Request = Omit<NewRecording, "projectId" | "textId">;

/** The latest order. The identifier is known once the server has accepted it. */
type Order = { number: number; request: Request; recordingId?: string };

const isSame = (a: Request, b: Request) =>
  a.voiceId === b.voiceId && a.text === b.text && a.language === b.language;

const mainButton = `${primaryButton} min-h-13 w-full px-6 text-lg aria-busy:cursor-progress aria-busy:opacity-100 lg:min-w-52`;

export type StudioProject = {
  id: string;
  /** The opened text. Missing for a new one: then recordings of the whole project are shown. */
  textId: string | undefined;
  /** Identifiers of all texts and their recordings. When they change, the recordings below are loaded again. */
  contents: string;
  /** Texts that are voiced together instead of the opened one. */
  selected: SavedText[];
  /** Missing when there is nothing to save. */
  onSave: (() => void) | undefined;
  onRecordingDeleted: () => Promise<unknown>;
  onVoice: (order: VoiceOrder) => Promise<unknown>;
};

/** Places outside of the scrolled content, missing for a moment while the page appears. */
export type Slots = {
  /** Under the content: here the button of a narrow window is always in sight. */
  actionBar: HTMLElement | null;
  /** In the header of the tab. The side panel does not have it. */
  tokens: HTMLElement | null;
};

type Props = {
  draft: Draft;
  onChange: (change: Partial<Draft>) => void;
  /** Missing until the person signs in. */
  project: StudioProject | undefined;
  onOrdered: (recording: Recording) => Promise<unknown>;
  /** The place of the collapsed panel with the projects goes to the text. */
  isTextWide: boolean;
  slots: Slots;
};

export function Studio({ draft, onChange, project, onOrdered, isTextWide, slots }: Props) {
  const { text, voiceId, language } = draft;
  const t = useTranslations("studio");
  const tProjects = useTranslations("projects");
  const tErrors = useTranslations("errors");
  const tSignIn = useTranslations("signIn");
  const [confirm, confirmDialog] = useConfirm();
  const openPaywall = usePaywall();
  const { nameOf, sort } = useLanguageNames();
  const { session, account, isSignedIn, refresh } = useSession();

  const voices = useLoad(api.getVoices);
  const languages = useLoad(api.getLanguages);
  const translations = useLoad(api.getTranslationLanguages);
  const refreshQuietly = useCallback(() => void refresh().catch(() => {}), [refresh]);
  const { recordings, hasMore, showMore, reload: reloadRecordings, isLoaded } = useRecordings(
    refreshQuietly,
    { projectId: project?.id, textId: project?.textId },
    project?.contents,
  );

  /** Missing until the person opens one of them. */
  const [openedTab, setOpenedTab] = useState<VoiceTab>();
  const [newVoice, setNewVoice] = useState<{ sample: File | undefined }>();
  const [voiceToTrain, setVoiceToTrain] = useState<Voice>();
  const [isSending, setIsSending] = useState(false);
  const [order, setOrder] = useState<Order>();
  const [requestToSignInFor, setRequestToSignInFor] = useState<Request>();
  const [error, setError] = useState<unknown>();

  // Another account has other voices and recordings.
  const { reload: reloadVoices } = voices;
  useEffect(() => {
    void reloadVoices();
  }, [account, reloadVoices]);

  useEffect(() => {
    void reloadRecordings();
  }, [account, reloadRecordings]);

  const chosenVoice = voices.data?.find(({ id }) => id === voiceId);
  // Until then it is the one with the chosen voice.
  const tab = openedTab ?? (chosenVoice?.isPreset ? "ready" : "own");
  const spoken = language || chosenVoice?.language || "";
  const canTranslate = !spoken || (translations.data?.includes(spoken) ?? true);
  // Nobody translates into some languages, but a voice still speaks its own.
  const spokenLanguages = [...new Set([...(translations.data ?? []), chosenVoice?.language ?? "", spoken])].filter(Boolean);

  const maxLength = session?.maxCharacters ?? FREE_LIMITS.characters;
  const selected = project?.selected ?? [];
  const cost = text.trim().length;
  const request = voiceId ? { voiceId, text, language: language || null } : undefined;
  const ordered = recordings.find(({ id }) => id === order?.recordingId);
  const translated = recordings.find(
    (recording) => recording.translatedText && recording.text === text.trim() && recording.language === spoken,
  );
  // The same text cannot be ordered twice by impatient clicks, but a changed one can join the queue.
  const isGenerating =
    isSending || (ordered !== undefined && isActive(ordered) && !!request && isSame(request, order!.request));
  const canGenerate = request !== undefined && cost > 0 && text.length <= maxLength && !isGenerating;

  async function attempt(action: () => Promise<unknown>) {
    setError(undefined);
    try {
      await action();
    } catch (reason) {
      setError(reason);
      if (isOutOfTokens(reason)) openPaywall();
    }
  }

  const lengthOf = (texts: SavedText[]) => texts.reduce((sum, { text }) => sum + text.length, 0);
  const orderCost = selected.length > 0 ? lengthOf(selected) : cost;
  const costOf = (texts: SavedText[]) => t("cost", { tokens: lengthOf(texts) });
  const reloadAfterOrder = () => Promise.all([reloadRecordings(), refresh()]);

  async function generate(request: Request) {
    if (!isSignedIn) {
      setRequestToSignInFor(request);
      return;
    }
    const next = { number: (order?.number ?? 0) + 1, request };
    setIsSending(true);
    setOrder(next);
    await attempt(async () => {
      let recording: Recording;
      try {
        recording = await api.createRecording({ ...request, projectId: project?.id, textId: project?.textId });
        setOrder({ ...next, recordingId: recording.id });
      } catch (reason) {
        setOrder(undefined);
        throw reason;
      }
      await Promise.all([reloadAfterOrder(), onOrdered(recording)]);
    });
    setIsSending(false);
  }

  async function voiceTexts(texts: SavedText[]) {
    setIsSending(true);
    setOrder(undefined);
    await attempt(async () => {
      try {
        const textIds = texts.map(({ id }) => id);
        await project!.onVoice({ textIds, voiceId: voiceId!, language: language || null });
      } finally {
        // Some of the texts could have been voiced before the failure.
        await reloadAfterOrder();
      }
    });
    setIsSending(false);
  }

  function chooseVoice(voice: Voice) {
    // Another language was chosen for the previous voice, the new one starts with its own.
    const isAnotherLanguage = chosenVoice !== undefined && chosenVoice.language !== voice.language;
    onChange({ voiceId: voice.id, ...(isAnotherLanguage && { language: "" }) });
  }

  function addVoice(voice: Voice) {
    setNewVoice(undefined);
    chooseVoice(voice);
    void reloadVoices();
  }

  function deleteVoice(voice: Voice) {
    const remove = async () => {
      // The tab stays open even without its last voice.
      setOpenedTab("own");
      await api.deleteVoice(voice.id);
      if (voice.id === voiceId) onChange({ voiceId: undefined });
      await reloadVoices();
    };
    confirm({
      title: t("delete"),
      text: t("deleteVoiceConfirm", { name: voice.name }),
      onConfirm: () => void attempt(remove),
    });
  }

  /** The field with the name shows the errors of this one. */
  async function renameRecording(id: string, name: string) {
    await api.renameRecording(id, name);
    await reloadRecordings();
  }

  function deleteRecording(id: string) {
    const remove = async () => {
      await api.deleteRecording(id);
      await Promise.all([reloadRecordings(), project?.onRecordingDeleted()]);
    };
    confirm({ title: t("delete"), text: t("deleteRecordingConfirm"), onConfirm: () => void attempt(remove) });
  }

  const button =
    selected.length > 0 ? (
      <button
        type="button"
        onClick={() => voiceTexts(selected)}
        disabled={!voiceId || isSending}
        title={voiceId ? costOf(selected) : t("chooseVoice")}
        className={mainButton}
      >
        {tProjects("voiceSelected", { count: selected.length })}
      </button>
    ) : (
      <button
        type="button"
        onClick={() => generate(request!)}
        disabled={!canGenerate}
        aria-busy={isGenerating}
        title={!voiceId ? t("chooseVoice") : cost === 0 ? tErrors("text_empty") : undefined}
        className={mainButton}
      >
        {/* The hidden label keeps the button as wide as it was. */}
        <span className="grid justify-items-center *:[grid-area:1/1]">
          <span className={isGenerating ? "invisible" : ""}>{t("generate")}</span>
          <span className={isGenerating ? "flex items-center gap-2" : "invisible ps-7"}>
            {isGenerating && <Spinner />}
            {t("generating")}
          </span>
        </span>
      </button>
    );

  return (
    <>
      {slots.tokens && createPortal(<TokenBadge cost={voiceId ? orderCost : undefined} />, slots.tokens)}
      <div className={project ? "min-w-0 lg:col-start-2" : "min-w-0"}>
        <div className="mb-2 text-center lg:mb-3">
          <VoiceTabs value={tab} onChange={setOpenedTab} />
        </div>
        <div
          // The panel gives 14rem, and the card with the voices stays as wide as it was: half of the rest without the gap.
          className={`grid grid-cols-1 gap-2 lg:gap-4 ${isTextWide ? "lg:grid-cols-[calc((100%-15rem)/2)_minmax(0,1fr)]" : "lg:grid-cols-2"}`}
        >
          <VoicePicker
            // Its own for each tab: the sample of a voice stops together with the button that stops it.
            key={tab}
            tab={tab}
            voices={voices.data}
            hasFailed={voices.error !== undefined}
            selectedId={voiceId}
            onSelect={chooseVoice}
            onAdd={(sample) => setNewVoice({ sample })}
            onDelete={deleteVoice}
            onTrain={(voice) => (canOpenTraining(session, voice) ? setVoiceToTrain(voice) : openPaywall())}
            onRetry={reloadVoices}
          />
          <TextPanel
            text={text}
            maxLength={maxLength}
            translation={translated?.translatedText ?? undefined}
            onChange={(text) => onChange({ text })}
            onSave={project?.onSave}
          />
        </div>

        <div className={`${card} mt-2 grid gap-2 p-4 lg:p-5 lg:mt-4 lg:grid-cols-[15rem_1fr_auto] lg:items-center lg:gap-6`}>
          <div className="grid gap-1 text-sm text-muted">
            {t("speakIn")}
            <ListSelect
              label={t("speakIn")}
              value={spoken}
              onChange={(next) => onChange({ language: next === chosenVoice?.language ? "" : next })}
              options={[
                ...(!spoken ? [{ value: "", name: t("filter") }] : []),
                ...sort(spokenLanguages).map((code) => ({ value: code, name: nameOf(code) })),
              ]}
              className={`${field} text-base text-ink`}
            />
          </div>
          <p className="text-[15px] text-muted">{t(canTranslate ? "translateHint" : "noTranslateHint")}</p>
          <div className="max-lg:hidden">{button}</div>
          {error !== undefined && <StudioError error={error} className="col-span-full text-[15px] max-lg:hidden" />}
        </div>

        {order && (isSending || ordered) && (
          <CurrentRecording key={order.number} recording={ordered} />
        )}
      </div>

      {slots.actionBar &&
        createPortal(
          <div className="mx-auto grid max-w-6xl gap-2 px-3 py-2 lg:px-6 lg:hidden">
            {error !== undefined && <StudioError error={error} className="text-[15px]" />}
            {button}
          </div>,
          slots.actionBar,
        )}

      {project && (
        <RecordingSearch
          // Another text has another list, so the search starts anew.
          key={`${project.id} ${project.textId}`}
          project={project}
          onFinished={refreshQuietly}
          onRename={renameRecording}
          onDelete={deleteRecording}
        >
          {isLoaded && (
            <RecordingList
              recordings={recordings}
              emptyText={t("recordingsEmpty")}
              onShowMore={hasMore ? showMore : undefined}
              onRename={renameRecording}
              onDelete={deleteRecording}
            />
          )}
        </RecordingSearch>
      )}

      {requestToSignInFor && (
        <SignInDialog
          title={tSignIn("title")}
          onSignedIn={() => {
            setRequestToSignInFor(undefined);
            void generate(requestToSignInFor);
          }}
          onClose={() => setRequestToSignInFor(undefined)}
        >
          <p className="mt-4">{tSignIn("lead")}</p>
          <p className="mt-2 text-muted">
            {tSignIn("tokens", { free: FREE_LIMITS.signUpTokens, cost: requestToSignInFor.text.trim().length })}
          </p>
        </SignInDialog>
      )}
      {confirmDialog}
      {newVoice && (
        <NewVoiceDialog
          sample={newVoice.sample}
          languages={languages.data ?? []}
          onCreated={addVoice}
          onClose={() => setNewVoice(undefined)}
        />
      )}
      {voiceToTrain && canOpenTraining(session, voiceToTrain) && (
        <TrainVoiceDialog
          voice={voiceToTrain}
          onChange={() => {
            void reloadVoices();
            refreshQuietly();
          }}
          onClose={() => setVoiceToTrain(undefined)}
        />
      )}
    </>
  );
}
