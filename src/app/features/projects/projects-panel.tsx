import { useEffect, useId, useRef } from "react";
import { useTranslations } from "use-intl";
import { Icon } from "@/components/icons";
import { field, iconButton, primaryButton } from "@/components/styles";
import type { Project, SavedText } from "@/lib/api";
import { useErrorText } from "@/lib/use-error-text";
import { NewProject } from "./new-project";
import { ProjectRow } from "./project-row";
import { SelectionToolbar } from "./selection-toolbar";
import { TextItem } from "./text-item";
import { titleOf } from "./title-of";
import { useMenu } from "./use-menu";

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
  /** Only on wide screens. */
  isCollapsed: boolean;
  onCollapse: (isCollapsed: boolean) => void;
  isExpanded: (projectId: string) => boolean;
  onSearch: (search: string) => void;
  onExpand: (projectId: string) => void;
  /** Without a text opens the editor for a new one. */
  onOpen: (projectId: string, text?: SavedText) => void;
  onToggleText: (projectId: string, textId: string) => void;
  onRenameText: (projectId: string, textId: string, name: string) => Promise<unknown>;
  onDeleteText: (projectId: string, text: SavedText) => void;
  onSelectAll: (isSelected: boolean) => void;
  onMerge: () => void;
  onDeleteSelected: () => void;
  onCreateProject: (name: string) => Promise<unknown>;
  onRenameProject: (projectId: string, name: string) => Promise<unknown>;
  onDeleteProject: (project: Project) => void;
};

/** The collapsed panel is a button at the edge of the window, away from the cards. The page is 72rem wide, a scrollbar takes 1rem. */
const COLLAPSED = "lg:size-14 lg:items-center lg:justify-center lg:ms-[calc(-0.7rem-max(0rem,(100vw-73rem)/2))]";

/**
 * Projects and their texts. On a wide screen it ends together with the list of recordings next to it, and a longer list is
 * scrolled inside. In the side panel and other narrow windows the same list opens from a button that names what is opened.
 */
export function ProjectsPanel(props: Props) {
  const { projects, current, texts, selected, search, error, isBusy, isCollapsed } = props;
  const t = useTranslations("projects");
  const errorText = useErrorText();

  const { menuRef, triggerRef, isOpen, open, close } = useMenu(() => props.onSearch(""));
  const menuId = useId();
  const listRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    // The opened text stands after its project, and both are marked.
    if (isOpen) [...listRef.current!.querySelectorAll("[aria-current]")].at(-1)?.scrollIntoView({ block: "nearest" });
  }, [isOpen]);

  const ownTexts = texts[current.id] ?? [];
  const opened = ownTexts.find(({ id }) => id === props.openedTextId);
  const detail = selected.length > 0 ? t("selected", { count: selected.length }) : opened && titleOf(opened);
  const triggerLabel = `${t("project")}: ${[current.name, detail].filter(Boolean).join(", ")}`;

  const wanted = search.trim().toLocaleLowerCase();
  const isMatch = (value: string) => value.toLocaleLowerCase().includes(wanted);
  const found = projects
    .map((project) => {
      const all = texts[project.id] ?? [];
      const own = all.filter((text) => isMatch(titleOf(text)) || isMatch(text.text));
      return { project, texts: isMatch(project.name) ? all : own };
    })
    .filter(({ project, texts }) => isMatch(project.name) || texts.length > 0);

  /** Choosing a text or starting a new one is what the menu was opened for. A project only shows its texts. */
  function openText(projectId: string, text?: SavedText) {
    props.onOpen(projectId, text);
    close();
  }

  async function createProject(name: string) {
    await props.onCreateProject(name);
    close();
  }

  return (
    <nav
      ref={menuRef}
      aria-label={t("title")}
      className={`relative flex min-w-0 flex-col gap-2 lg:row-span-3 lg:mt-15.5 lg:gap-3 lg:rounded-2xl lg:border lg:border-line lg:bg-surface lg:contain-size ${isCollapsed ? COLLAPSED : "lg:p-3"}`}
    >
      <div className="hidden items-center justify-between lg:flex">
        {!isCollapsed && <h2 className="ps-1 text-lg font-semibold">{t("title")}</h2>}
        <button
          type="button"
          onClick={() => props.onCollapse(!isCollapsed)}
          aria-expanded={!isCollapsed}
          aria-label={t("title")}
          title={t("title")}
          className={`${iconButton} -my-1 size-9!`}
        >
          <Icon name="projects" className="size-6 rtl:-scale-x-100" />
        </button>
      </div>
      <button
        ref={triggerRef}
        type="button"
        onClick={isOpen ? close : open}
        aria-expanded={isOpen}
        aria-controls={menuId}
        aria-label={triggerLabel}
        title={triggerLabel}
        className="flex h-10 w-full items-center gap-2 rounded-xl border border-line bg-surface ps-3 pe-2.5 text-start transition-colors hover:border-accent aria-expanded:border-accent lg:hidden"
      >
        <span className={`truncate font-medium ${detail ? "max-w-1/2 shrink-0" : "min-w-0 flex-1"}`}>{current.name}</span>
        {detail && (
          <span className={`min-w-0 flex-1 truncate text-[15px] ${selected.length > 0 ? "text-accent" : "text-muted"}`}>
            <bdi>{detail}</bdi>
          </span>
        )}
        <Icon name="chevron" className={`size-4 text-muted transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {error !== undefined && (
        <p role="alert" className="px-2 text-sm text-record">
          {errorText(error)}
        </p>
      )}

      <div
        id={menuId}
        className={`flex-col gap-2 max-lg:absolute max-lg:inset-x-0 max-lg:top-full max-lg:z-10 max-lg:mt-2 max-lg:max-h-[max(13rem,calc(100dvh-15.25rem))] max-lg:rounded-2xl max-lg:border max-lg:border-line max-lg:bg-surface max-lg:p-2 max-lg:shadow-lg ${isCollapsed ? "lg:hidden" : "lg:contents"} ${isOpen ? "flex" : "hidden"}`}
      >
        <label className="relative block shrink-0">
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

        {/* The list cuts off what sticks out, so the frame of a focused button is drawn inside it. */}
        <ul
          ref={listRef}
          className="min-h-0 space-y-1 overflow-y-auto [&_button]:-outline-offset-2 [scrollbar-width:thin]"
        >
          {found.map(({ project, texts }) => {
            const isCurrent = project.id === current.id;
            const isExpanded = wanted !== "" || props.isExpanded(project.id);
            return (
              <li key={project.id}>
                <ProjectRow
                  project={project}
                  isCurrent={isCurrent}
                  isExpanded={isExpanded}
                  onOpen={() => props.onOpen(project.id)}
                  onExpand={() => props.onExpand(project.id)}
                  onRename={(name) => props.onRenameProject(project.id, name)}
                  onDelete={() => props.onDeleteProject(project)}
                />
                {isExpanded && (
                  <div className="ms-6">
                    <ul className="mt-1">
                      {texts.map((text) => (
                        <TextItem
                          key={text.id}
                          text={text}
                          isOpened={text.id === props.openedTextId}
                          isSelected={selected.some(({ id }) => id === text.id)}
                          onToggle={() => props.onToggleText(project.id, text.id)}
                          onOpen={() => openText(project.id, text)}
                          onRename={(name) => props.onRenameText(project.id, text.id, name)}
                          onDelete={() => props.onDeleteText(project.id, text)}
                        />
                      ))}
                    </ul>
                    <button
                      type="button"
                      onClick={() => openText(project.id)}
                      aria-label={`${t("newText")}: ${project.name}`}
                      className="flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-[15px] text-accent transition-colors hover:bg-accent-soft"
                    >
                      <Icon name="plus" className="size-4" />
                      {t("newText")}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {found.length === 0 && <p className="px-2 text-[15px] text-muted">{t("nothingFound")}</p>}

        {selected.length > 0 ? (
          <SelectionToolbar
            count={selected.length}
            total={ownTexts.length}
            isBusy={isBusy}
            onSelectAll={props.onSelectAll}
            onMerge={props.onMerge}
            onDelete={props.onDeleteSelected}
          />
        ) : (
          <div className="shrink-0">
            <NewProject onCreate={createProject} className={primaryButton}>
              {t("create")}
            </NewProject>
          </div>
        )}
      </div>
    </nav>
  );
}
