import { useEffect, useState } from "react";

const KEY = "projects-collapsed";

/** Whether the panel with the projects is only a narrow strip, also after a reload. */
export function useCollapsed() {
  const [isCollapsed, setIsCollapsed] = useState(() => localStorage.getItem(KEY) === "true");
  useEffect(() => localStorage.setItem(KEY, String(isCollapsed)), [isCollapsed]);
  return [isCollapsed, setIsCollapsed] as const;
}
