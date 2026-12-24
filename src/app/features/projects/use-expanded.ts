import { useEffect, useState } from "react";

const KEY = "expanded-projects";

/** Which projects show their texts, also after a reload. Opening a project expands it, and only the person collapses it. */
export function useExpanded(openedId: string | undefined) {
  const [ids, setIds] = useState<string[]>(() => JSON.parse(localStorage.getItem(KEY) ?? "[]"));
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(ids)), [ids]);

  const [lastOpenedId, setLastOpenedId] = useState<string>();
  if (openedId !== lastOpenedId) {
    setLastOpenedId(openedId);
    if (openedId && !ids.includes(openedId)) setIds([...ids, openedId]);
  }

  const isExpanded = (id: string) => ids.includes(id);
  const toggleExpanded = (id: string) =>
    setIds(isExpanded(id) ? ids.filter((other) => other !== id) : [...ids, id]);
  return { isExpanded, toggleExpanded };
}
