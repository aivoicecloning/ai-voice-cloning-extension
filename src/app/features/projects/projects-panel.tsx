import { useTranslations } from "use-intl";
import { Icon } from "@/components/icons";
import { field, iconButton } from "@/components/styles";
import type { Project, SavedText } from "@/lib/api";
import { useErrorText } from "@/lib/use-error-text";
import { ProjectMenu } from "./project-menu";
import { SelectionToolbar } from "./selection-toolbar";
import { TextItem } from "./text-item";

type Props = {
  projects: Project[];
  current: Project;
  /** By project. A project is missing until its texts are loaded. */
  texts: Partial<Record<string, SavedText[]>>;
  openedTextId: string | undefined;
  /** Texts of the current project. */
  selected: SavedText[];
  search: string;
  error: unknown;
  isBusy: boolean;
  isExpanded: (projectId: string) => boolean;
  onSearch: (search: string) => void;
  onExpand: (projectId: string) => void;
  /** Without a text opens the editor for a new one. */
  onOpen: (projectId: string, text?: SavedText, recordingId?: string) => void;
  onToggleText: (projectId: string, textId: string) => void;
  onSelectAll: (isSelected: boolean) => void;
  onMerge: () => void;
  onDeleteSelected: () => void;
  onCreateProject: () => void;
  onRenameProject: (project: Project) => void;
  onDeleteProject: (project: Project) => void;
};

/**
 * Projects, their texts and the recordings of every text. The side panel and other narrow windows choose the project in
 * a menu and show only its texts.
 */
export function ProjectsPanel(props: Props) {
  const { projects, current, texts, selected, search, error, isBusy } = props;
  const t = useTranslations("projects");
  const errorText = useErrorText();

  const ownCount = texts[current.id]?.length ?? 0;
  const wanted = search.trim().toLocaleLowerCase();
  const isMatch = (value: string) => value.toLocaleLowerCase().includes(wanted);
  const found = projects
    .map((project) => {
      const all = texts[project.id] ?? [];
      return { project, texts: isMatch(project.name) ? all : all.filter(({ text }) => isMatch(text)) };
    })
    .filter(({ project, texts }) => isMatch(project.name) || texts.length > 0);

  return (
    <nav
      aria-label={t("title")}
      className="flex min-w-0 flex-col gap-2 lg:sticky lg:top-20.25 lg:h-[calc(100cqh-6.0625rem)] lg:self-start lg:rounded-2xl lg:border lg:border-line lg:bg-surface lg:p-3"
    >
      <div className="flex lg:hidden">
        <ProjectMenu
          projects={projects}
          current={current}
          onOpen={props.onOpen}
          onCreate={props.onCreateProject}
          onRename={props.onRenameProject}
          onDelete={props.onDeleteProject}
        />
      </div>
      <div className="hidden gap-1 lg:flex">
        <label className="relative min-w-0 flex-1">
          <Icon name="search" className="absolute start-3 top-3 size-5 text-muted" />
          <input
            type="search"
            value={search}
            onChange={(event) => props.onSearch(event.target.value)}
            aria-label={t("search")}
            placeholder={t("search")}
            className={`${field} ps-10`}
          />
        </label>
        <button
          type="button"
          onClick={props.onCreateProject}
          aria-label={t("create")}
          title={t("create")}
          className={`${iconButton} size-11 shrink-0`}
        >
          <Icon name="plus" />
        </button>
      </div>

      {selected.length > 0 && (
        <SelectionToolbar
          count={selected.length}
          total={ownCount}
          isBusy={isBusy}
          onSelectAll={props.onSelectAll}
          onMerge={props.onMerge}
          onDelete={props.onDeleteSelected}
        />
      )}
      {error !== undefined && (
        <p role="alert" className="px-2 text-sm text-record">
          {errorText(error)}
        </p>
      )}

      <ul
        className={`min-h-0 space-y-1 overflow-y-auto [scrollbar-width:thin] max-lg:max-h-46 max-lg:rounded-xl max-lg:border max-lg:border-line max-lg:bg-surface max-lg:p-1 ${ownCount === 0 ? "max-lg:hidden" : ""}`}
      >
        {found.map(({ project, texts }) => {
          const isCurrent = project.id === current.id;
          const isExpanded = wanted !== "" || props.isExpanded(project.id);
          return (
            <li key={project.id} className={isCurrent ? undefined : "max-lg:hidden"}>
              <div className="flex items-center rounded-xl transition-colors hover:bg-accent-soft has-aria-current:bg-accent-soft max-lg:hidden">
                <button
                  type="button"
                  onClick={() => props.onOpen(project.id)}
                  aria-current={isCurrent || undefined}
                  className="min-h-11 min-w-0 flex-1 truncate ps-3 text-start aria-current:font-medium"
                >
                  {project.name}
                </button>
                {isCurrent && !project.isDefault && (
                  <>
                    <button
                      type="button"
                      onClick={() => props.onRenameProject(project)}
                      aria-label={t("rename")}
                      title={t("rename")}
                      className={`${iconButton} size-8`}
                    >
                      <Icon name="edit" className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => props.onDeleteProject(project)}
                      aria-label={t("delete")}
                      title={t("delete")}
                      className={`${iconButton} size-8`}
                    >
                      <Icon name="trash" className="size-4" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => props.onExpand(project.id)}
                  aria-expanded={isExpanded}
                  aria-label={t("showTexts", { name: project.name })}
                  title={t("showTexts", { name: project.name })}
                  className={`${iconButton} size-10`}
                >
                  <Icon name="triangle" className={`size-4 transition-transform ${isExpanded ? "rotate-180" : ""}`} />
                </button>
              </div>
              {(isExpanded || isCurrent) && (
                <div className={isExpanded ? undefined : "lg:hidden"}>
                  <ul className="lg:mt-1">
                    {texts.map((text) => (
                      <TextItem
                        key={text.id}
                        text={text}
                        isOpened={text.id === props.openedTextId}
                        isSelected={selected.some(({ id }) => id === text.id)}
                        onToggle={() => props.onToggleText(project.id, text.id)}
                        onOpen={(recordingId) => props.onOpen(project.id, text, recordingId)}
                      />
                    ))}
                  </ul>
                  {isCurrent && (
                    <button
                      type="button"
                      onClick={() => props.onOpen(project.id)}
                      className="flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-[15px] text-accent transition-colors hover:bg-accent-soft"
                    >
                      <Icon name="plus" className="size-4" />
                      {t("newText")}
                    </button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {found.length === 0 && <p className="px-2 text-[15px] text-muted">{t("nothingFound")}</p>}
    </nav>
  );
}
