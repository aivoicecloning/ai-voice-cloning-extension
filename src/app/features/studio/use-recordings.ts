import { useCallback, useEffect, useState } from "react";
import { api, type RecordingFilter, type RecordingStatus } from "@/lib/api";
import { useLoad, useReloadOnChange } from "@/lib/use-load";

const PAGE_SIZE = 10;
const POLL_MS = 2000;

export const isActive = ({ status }: { status: RecordingStatus }) => status === "queued" || status === "running";

/** Reloads what is being made until it is done. Then `onFinished` runs: a failed recording returns its tokens. */
export function useProgress(activeCount: number, reload: () => void, onFinished: () => void) {
  useEffect(() => {
    if (activeCount === 0) return;
    const timer = setInterval(reload, POLL_MS);
    return () => {
      clearInterval(timer);
      onFinished();
    };
  }, [activeCount, reload, onFinished]);
}

/**
 * The list of recordings, which follows unfinished ones until they are done. Empty without a project.
 * It is loaded again when `contents` of the project change.
 */
export function useRecordings(
  onFinished: () => void,
  { projectId, textId, search }: Partial<RecordingFilter>,
  contents: string | undefined,
) {
  const [take, setTake] = useState(PAGE_SIZE);
  const load = useCallback(
    async () => (projectId ? api.getRecordings(take, { projectId, textId, search }) : { items: [], total: 0 }),
    [take, projectId, textId, search],
  );
  const { data, reload } = useLoad(load);
  useReloadOnChange(reload);
  useEffect(() => {
    void reload();
  }, [contents, reload]);
  useProgress(data?.items.filter(isActive).length ?? 0, reload, onFinished);

  return {
    isLoaded: data !== undefined,
    recordings: data?.items ?? [],
    hasMore: (data?.total ?? 0) > take,
    showMore: () => setTake(take + PAGE_SIZE),
    reload,
  };
}
