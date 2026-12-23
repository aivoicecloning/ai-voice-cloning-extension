import { useTranslations } from "use-intl";
import { Dropdown } from "@/components/dropdown";
import { Icon } from "@/components/icons";
import type { Project } from "@/lib/api";

type Props = {
  projects: Project[];
  current: Project;
  onOpen: (id: string) => void;
  onCreate: () => void;
  onRename: (project: Project) => void;
  onDelete: (project: Project) => void;
};

const rowButton =
  "me-1 inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-accent/25 hover:text-ink";

/** Everything about projects in one line: choosing, creating, renaming and deleting. */
export function ProjectMenu({ projects, current, onOpen, onCreate, onRename, onDelete }: Props) {
  const t = useTranslations("projects");
  return (
    <Dropdown
      label={`${t("project")}: ${current.name}`}
      className="min-w-0 flex-1"
      triggerClassName="flex h-10 w-full items-center gap-2 rounded-xl border border-line bg-surface ps-3 pe-2.5 font-medium transition-colors hover:border-accent"
      panelClassName="inset-x-0 z-10 p-1.5"
      trigger={
        <>
          <span className="min-w-0 flex-1 truncate">{current.name}</span>
          <Icon name="chevron" className="size-4 text-muted" />
        </>
      }
    >
      <ul aria-label={t("title")} className="max-h-[40dvh] min-h-28 overflow-y-auto rounded-xl bg-accent-soft">
        {projects.map((project) => (
          <li
            key={project.id}
            className="flex items-center rounded-xl transition-colors hover:bg-accent/10 not-only:has-aria-current:bg-accent/20"
          >
            <button
              type="button"
              data-closes
              onClick={() => onOpen(project.id)}
              aria-current={project.id === current.id || undefined}
              className="min-h-11 min-w-0 flex-1 truncate px-3 text-start aria-current:font-medium"
            >
              {project.name}
            </button>
            {!project.isDefault && (
              <>
                <button
                  type="button"
                  data-closes
                  onClick={() => onRename(project)}
                  aria-label={`${t("rename")}: ${project.name}`}
                  title={t("rename")}
                  className={rowButton}
                >
                  <Icon name="edit" className="size-4" />
                </button>
                <button
                  type="button"
                  data-closes
                  onClick={() => onDelete(project)}
                  aria-label={`${t("delete")}: ${project.name}`}
                  title={t("delete")}
                  className={rowButton}
                >
                  <Icon name="trash" className="size-4" />
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
      <hr className="mx-3 my-1.5 border-muted/50" />
      <button
        type="button"
        data-closes
        onClick={onCreate}
        className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 font-medium text-accent transition-colors hover:bg-accent-soft"
      >
        <Icon name="plus" className="size-4" />
        {t("create")}
      </button>
    </Dropdown>
  );
}
