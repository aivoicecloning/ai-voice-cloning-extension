import { useCallback, useEffect, useRef, useState } from "react";
import { onAppEvent } from "./worker";

type State<T> = { data?: T; error?: unknown };

/** Loads data when the component appears and again whenever `load` changes, so `load` must be stable. */
export function useLoad<T>(load: () => Promise<T>) {
  const [state, setState] = useState<State<T>>({});

  const latestLoad = useRef(load);
  const lastStarted = useRef(0);
  const lastShown = useRef(0);

  /** Loads what is needed now, even for an action that began before signing in or in another project. */
  const reload = useCallback(() => {
    const number = ++lastStarted.current;
    /** Answers can come in another order: an old one must not replace a newer one. */
    const show = (change: (previous: State<T>) => State<T>) => {
      if (number <= lastShown.current) return;
      lastShown.current = number;
      setState(change);
    };
    return latestLoad.current().then(
      (data) => show(() => ({ data })),
      (error: unknown) => show((previous) => ({ ...previous, error })),
    );
  }, []);

  useEffect(() => {
    latestLoad.current = load;
    void reload();
  }, [load, reload]);

  return { ...state, reload };
}

/** Loads the data again when a text comes from a web page or something changes on the website. */
export function useReloadOnChange(reload: () => void) {
  useEffect(() => onAppEvent("changed", reload), [reload]);
}
