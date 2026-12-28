import { useTranslations } from "use-intl";
import { useEffect, useState, type ChangeEvent, type ReactNode } from "react";
import { Icon } from "@/components/icons";
import { card, field } from "@/components/styles";
import { view } from "@/lib/view";
import { RecordingList } from "./recording-list";
import type { StudioProject } from "./studio";
import { useRecordings } from "./use-recordings";

/** The server is asked only after a pause in typing. */
const PAUSE_MS = 300;

type Props = {
  project: StudioProject;
  onFinished: () => void;
  onRename: (id: string, name: string) => Promise<unknown>;
  onDelete: (id: string) => void;
  /** Shown while nothing is searched for or found yet. */
  children: ReactNode;
};

/**
 * A search among all recordings of the project, and the list below it. In the tab they are two cells of the grid of the page,
 * in the side panel a card like the others.
 */
export function RecordingSearch({ project, onFinished, onRename, onDelete, children }: Props) {
  const t = useTranslations("studio");
  const tProjects = useTranslations("projects");
  const [typed, setTyped] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setSearch(typed.trim()), PAUSE_MS);
    return () => clearTimeout(timer);
  }, [typed]);

  const list =
    typed.trim() && search ? (
      <Found project={project} search={search} onFinished={onFinished} onRename={onRename} onDelete={onDelete}>
        {children}
      </Found>
    ) : (
      children
    );
  const input = {
    type: "search",
    value: typed,
    onChange: (event: ChangeEvent<HTMLInputElement>) => setTyped(event.target.value),
    "aria-label": `${tProjects("search")}: ${t("recordings")}`,
  };
  const icon = <Icon name="search" className="absolute start-3 top-3 size-5 text-muted" />;

  if (view === "panel") {
    return (
      <section aria-labelledby="recordings-title" className={`${card} min-w-0 p-4 lg:col-start-2`}>
        <h2 id="recordings-title" className="text-lg font-semibold">
          {t("recordings")}
        </h2>
        <label className="relative mt-3 block">
          {icon}
          <input {...input} placeholder={tProjects("search")} className={`${field} ps-10`} />
        </label>
        <div className="[&_li]:gap-y-2 [&_li]:py-3 [&>ul]:border-b-0 [&>ul>li:last-child]:pb-0">{list}</div>
      </section>
    );
  }
  return (
    <>
      <label className="relative mt-2 block lg:col-start-2">
        {icon}
        <input
          {...input}
          placeholder={t("recordings")}
          className={`${field} ps-10 text-lg placeholder:font-semibold placeholder:text-ink`}
        />
      </label>
      <section aria-labelledby="recordings-title" className="min-w-0 lg:col-start-2 lg:-mt-2">
        <h2 id="recordings-title" className="sr-only">
          {t("recordings")}
        </h2>
        {list}
      </section>
    </>
  );
}

function Found({ project, search, onFinished, onRename, onDelete, children }: Props & { search: string }) {
  const t = useTranslations("projects");
  const { recordings, isLoaded, hasMore, showMore, reload } = useRecordings(
    onFinished,
    { projectId: project.id, search },
    project.contents,
  );
  if (!isLoaded) return children;

  async function rename(id: string, name: string) {
    await onRename(id, name);
    await reload();
  }

  return (
    <RecordingList
      recordings={recordings}
      emptyText={t("nothingFound")}
      onShowMore={hasMore ? showMore : undefined}
      onRename={rename}
      onDelete={onDelete}
    />
  );
}
