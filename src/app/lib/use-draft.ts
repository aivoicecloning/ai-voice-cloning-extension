import { useEffect } from "react";
import type { Draft } from "@/shared/protocol";
import { ask } from "./worker";

/** Saves what is being written after every change, because the panel can be closed at any moment. */
export function useSavedDraft(draft: Draft) {
  useEffect(() => {
    void ask({ type: "save-draft", draft }).catch(() => {});
  }, [draft]);
}
