import { useTranslations } from "use-intl";
import { useEffect, useState, type ReactNode } from "react";
import { Icon } from "@/components/icons";
import { field } from "@/components/styles";
import { RecordingList } from "./recording-list";
import type { StudioProject } from "./studio";
import { useRecordings } from "./use-recordings";

/** The server is asked only after a pause in typing. */
const PAUSE_MS = 300;

type Props = {
  project: StudioProject;
  onFinished: () => void;
  onDelete: (id: string) => void;
  /** Shown while nothing is searched for. */
  children: ReactNode;
};

/** The title of the recordings, which is also a search among all recordings of the project. */
export function RecordingSearch({ project, onFinished, onDelete, children }: Props) {
  const t = useTranslations("studio");
  const tProjects = useTranslations("projects");
  const [typed, setTyped] = useState("");
  const [search, setSearch] = useState("");
  const { chosenRecording } = project;
  const [lastChosen, setLastChosen] = useState(chosenRecording);

  // The recording that was chosen in the list of texts may be not among the found ones.
  if (chosenRecording !== lastChosen) {
    setLastChosen(chosenRecording);
    setTyped("");
  }

  useEffect(() => {
    const timer = setTimeout(() => setSearch(typed.trim()), PAUSE_MS);
    return () => clearTimeout(timer);
  }, [typed]);

  return (
    <section aria-labelledby="recordings-title" className="mt-4 lg:mt-6">
      <h2 id="recordings-title" className="sr-only">
        {t("recordings")}
      </h2>
      <label className="relative block">
        <Icon name="search" className="absolute start-3 top-3 size-5 text-muted" />
        <input
          type="search"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          aria-label={`${tProjects("search")}: ${t("recordings")}`}
          placeholder={t("recordings")}
          className={`${field} ps-10 text-lg placeholder:font-semibold placeholder:text-ink`}
        />
      </label>
      {typed.trim() && search ? (
        <Found project={project} search={search} onFinished={onFinished} onDelete={onDelete} />
      ) : (
        children
      )}
    </section>
  );
}

function Found({ project, search, onFinished, onDelete }: Omit<Props, "children"> & { search: string }) {
  const t = useTranslations("projects");
  const { recordings, isLoaded, hasMore, showMore } = useRecordings(
    onFinished,
    { projectId: project.id, search },
    project.contents,
  );
  if (!isLoaded) return null;

  return (
    <RecordingList
      recordings={recordings}
      chosen={undefined}
      emptyText={t("nothingFound")}
      onShowMore={hasMore ? showMore : undefined}
      onDelete={onDelete}
    />
  );
}
