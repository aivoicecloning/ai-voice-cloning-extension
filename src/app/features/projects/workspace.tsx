import { useEffect, useRef, useState } from "react";
import { useTranslations } from "use-intl";
import { useConfirm } from "@/components/confirm";
import { useSession } from "@/features/session/session";
import { Studio, type Slots } from "@/features/studio/studio";
import { api, type Project, type Recording, type SavedText, type VoiceOrder } from "@/lib/api";
import { useSavedDraft } from "@/lib/use-draft";
import type { Draft } from "@/shared/protocol";
import { ProjectsPanel } from "./projects-panel";
import { titleOf } from "./title-of";
import { useCollapsed } from "./use-collapsed";
import { useExpanded } from "./use-expanded";
import { useTexts } from "./use-texts";

const NEW_TEXT = { text: "", textId: undefined };

/**
 * The button of the collapsed panel stands next to the cards, and the cards in the middle of the page: everything moves by
 * half of the button with its gap. In a narrower window there is less room for that. The page is 72rem wide.
 */
const COLLAPSED =
  "lg:grid-cols-[3.5rem_minmax(0,1fr)] lg:-ms-[min(2.25rem,0.75rem+max(0rem,(100vw-73rem)/2))] lg:me-[min(2.25rem,0.75rem+max(0rem,(100vw-73rem)/2))]";

type Props = {
  /** Empty until the person signs in. */
  projects: Project[];
  /** What was left unfinished when the extension was closed. */
  start: Draft | null;
  slots: Slots;
  onProjectsChange: () => Promise<unknown>;
};

/** Projects with their texts, and the studio for the opened text. */
export function Workspace({ projects, start, slots, onProjectsChange }: Props) {
  const t = useTranslations("projects");
  const { account } = useSession();
  const [confirm, confirmDialog] = useConfirm();

  const [draft, setDraft] = useState<Draft>(start ?? { ...NEW_TEXT, language: "" });
  const changeDraft = (change: Partial<Draft>) => setDraft((current) => ({ ...current, ...change }));
  useSavedDraft(draft);
  // Without an account the studio works up to the moment when speech has to be generated.
  const project: Project | undefined = projects.find(({ id }) => id === draft.projectId) ?? projects[0];

  /** Only texts of the opened project can be selected. */
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<unknown>();

  const { isExpanded, toggleExpanded } = useExpanded(project?.id);
  const {
    texts,
    error: loadError,
    reload: reloadTexts,
  } = useTexts(
    projects.map(({ id }) => id).filter((id) => search.trim() !== "" || id === project?.id || isExpanded(id)),
  );

  const [isCollapsed, setIsCollapsed] = useCollapsed();
  const problem = error ?? loadError;
  // The panel shows what went wrong, so it opens for that.
  const isPanelCollapsed = project !== undefined && isCollapsed && problem === undefined;

  function collapse(isCollapsed: boolean) {
    setError(undefined);
    setIsCollapsed(isCollapsed);
  }

  const ownTexts = (project && texts[project.id]) ?? [];
  const selected = ownTexts.filter(({ id }) => selectedIds.includes(id));
  const stored = ownTexts.find(({ id }) => id === draft.textId);
  const words = draft.text.trim();
  const isUnsaved = words !== "" && words !== stored?.text;

  const previousAccount = useRef(account);
  useEffect(() => {
    const wasSignedIn = typeof previousAccount.current === "string";
    const isSamePerson = previousAccount.current === account;
    previousAccount.current = account;
    // The next person at this computer must not see a saved text of the previous one.
    if (wasSignedIn && !isSamePerson) setDraft((current) => (current.textId ? { ...current, ...NEW_TEXT } : current));
  }, [account]);

  async function saveDraft() {
    if (!project || !isUnsaved) return;
    const { id } = stored
      ? await api.changeSavedText(project.id, stored.id, words)
      : await api.addText(project.id, words);
    // The person may have typed more meanwhile.
    changeDraft({ textId: id });
  }

  async function run(action: () => Promise<unknown>) {
    if (isBusy) return;
    setIsBusy(true);
    setError(undefined);
    try {
      await action();
    } catch (reason) {
      setError(reason);
    }
    await reloadTexts();
    setIsBusy(false);
  }

  /** The texts of the project are shown, and `selectedIds` of them are ticked. */
  function enter(projectId: string, selectedIds: string[] = []) {
    setSelectedIds(selectedIds);
    changeDraft({ projectId });
  }

  /** What was typed is saved before something else takes its place. */
  const open = (projectId: string, text?: SavedText) =>
    run(async () => {
      // It is opened already: what is in the editor stays.
      if (text && text.id === draft.textId) return;
      await saveDraft();
      changeDraft(text ? { textId: text.id, text: text.text } : NEW_TEXT);
      if (projectId !== project?.id) enter(projectId);
    });

  function toggleText(projectId: string, id: string) {
    if (projectId === project?.id) {
      setSelectedIds((ids) => (ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]));
    } else {
      void run(async () => {
        await saveDraft();
        changeDraft(NEW_TEXT);
        enter(projectId, [id]);
      });
    }
  }

  const merge = (projectId: string) =>
    run(async () => {
      await saveDraft();
      const merged = await api.mergeSavedTexts(projectId, selected.map(({ id }) => id));
      setSelectedIds([]);
      changeDraft({ textId: merged.id, text: merged.text });
    });

  function deleteSelected(projectId: string) {
    const remove = async () => {
      for (const { id } of selected) {
        await api.deleteSavedText(projectId, id);
        if (id === draft.textId) changeDraft(NEW_TEXT);
      }
    };
    confirm({
      title: t("deleteTexts"),
      text: t("deleteTextsConfirm", { count: selected.length }),
      onConfirm: () => void run(remove),
    });
  }

  function deleteText(projectId: string, text: SavedText) {
    const remove = async () => {
      await api.deleteSavedText(projectId, text.id);
      if (text.id === draft.textId) changeDraft(NEW_TEXT);
    };
    confirm({
      title: t("deleteText"),
      text: t("deleteTextConfirm", { name: titleOf(text) }),
      onConfirm: () => void run(remove),
    });
  }

  /** The studio shows the errors of this one. */
  async function voice(projectId: string, order: VoiceOrder) {
    try {
      await saveDraft();
      await api.voiceSavedTexts(projectId, order);
      setSelectedIds([]);
      changeDraft(NEW_TEXT);
    } finally {
      await reloadTexts();
    }
  }

  /** The words that were just voiced have become a text of the project. */
  async function openOrdered({ textId, text }: Recording) {
    await reloadTexts();
    // The person may have opened or typed something else meanwhile.
    setDraft((current) => (current.text.trim() === text ? { ...current, textId } : current));
  }

  async function renameText(projectId: string, textId: string, name: string) {
    await api.renameSavedText(projectId, textId, name);
    await reloadTexts();
  }

  async function renameProject(projectId: string, name: string) {
    await api.renameProject(projectId, name);
    await onProjectsChange();
  }

  async function createProject(name: string) {
    await saveDraft();
    const { id } = await api.createProject(name);
    await onProjectsChange();
    changeDraft(NEW_TEXT);
    enter(id);
  }

  function deleteProject({ id, name }: Project) {
    const remove = async () => {
      await api.deleteProject(id);
      if (id === project?.id) {
        changeDraft(NEW_TEXT);
        setSelectedIds([]);
      }
      await onProjectsChange();
    };
    confirm({ title: t("delete"), text: t("deleteConfirm", { name }), onConfirm: () => void run(remove) });
  }

  const columns = isPanelCollapsed ? COLLAPSED : "lg:grid-cols-[17.5rem_minmax(0,1fr)]";
  return (
    <div className={`grid grid-cols-1 gap-2 lg:gap-4 ${project ? columns : ""}`}>
      {project && (
        <ProjectsPanel
          projects={projects}
          current={project}
          texts={texts}
          openedTextId={draft.textId}
          selected={selected}
          search={search}
          error={problem}
          isBusy={isBusy}
          isCollapsed={isPanelCollapsed}
          onCollapse={collapse}
          isExpanded={isExpanded}
          onSearch={setSearch}
          onExpand={toggleExpanded}
          onOpen={open}
          onToggleText={toggleText}
          onRenameText={renameText}
          onDeleteText={deleteText}
          onSelectAll={(isSelected) => setSelectedIds(isSelected ? ownTexts.map(({ id }) => id) : [])}
          onMerge={() => merge(project.id)}
          onDeleteSelected={() => deleteSelected(project.id)}
          onCreateProject={createProject}
          onRenameProject={renameProject}
          onDeleteProject={deleteProject}
        />
      )}

      {/* The panel already shows the name. */}
      {project && <h1 className="sr-only">{project.name}</h1>}
      <Studio
        draft={draft}
        onChange={changeDraft}
        onOrdered={openOrdered}
        isTextWide={isPanelCollapsed}
        slots={slots}
        project={
          project && {
            id: project.id,
            // The opened text may have been deleted in another tab.
            textId: stored?.id,
            // With the texts: after a merge the recordings are the same, but belong to another text.
            contents: ownTexts
              .map((text) => [text.id, titleOf(text), ...text.recordings.map(({ id }) => id)].join())
              .join(";"),
            selected,
            // Until the texts are loaded it is not known whether the draft differs from the saved one.
            onSave: isUnsaved && texts[project.id] ? () => void run(saveDraft) : undefined,
            onRecordingDeleted: reloadTexts,
            onVoice: (order) => voice(project.id, order),
          }
        }
      />

      {confirmDialog}
    </div>
  );
}
