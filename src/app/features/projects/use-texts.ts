import { useCallback } from "react";
import { useSession } from "@/features/session/session";
import { isActive, useProgress } from "@/features/studio/use-recordings";
import { api, type SavedText } from "@/lib/api";
import { useLoad, useReloadOnChange } from "@/lib/use-load";

/** The texts of the given projects, by project. A project is missing until its texts are loaded. */
export function useTexts(projectIds: string[]) {
  const { refresh } = useSession();
  // The same projects must not be loaded again on every render.
  const key = projectIds.join();
  const load = useCallback(async () => {
    const ids = key === "" ? [] : key.split(",");
    const lists = await Promise.all(ids.map(async (id) => [id, await api.getSavedTexts(id)] as const));
    return Object.fromEntries(lists) as Partial<Record<string, SavedText[]>>;
  }, [key]);
  const { data: texts = {}, error, reload } = useLoad(load);
  useReloadOnChange(reload);

  const recordings = Object.values(texts).flatMap((list = []) => list.flatMap((text) => text.recordings));
  useProgress(
    recordings.filter(isActive).length,
    reload,
    useCallback(() => void refresh().catch(() => {}), [refresh]),
  );
  return { texts, error, reload };
}
