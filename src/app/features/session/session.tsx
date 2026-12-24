import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, type Session } from "@/lib/api";
import { onAppEvent } from "@/lib/worker";

type SessionContextValue = {
  /** Null for people who have not done anything yet. */
  session: Session | null;
  isSignedIn: boolean;
  /** False until it is known whether the person has signed in. */
  isLoaded: boolean;
  /** Changes together with the person. Those who signed in with Telegram have no email. */
  account: string | boolean | undefined;
  /** Whether voices and texts of this person may be sent to a partner service. */
  allowExternal: boolean;
  setAllowExternal: (isAllowed: boolean) => void;
  refresh: () => Promise<void>;
  /** Creates a guest account if there is no account, so that a voice can be saved before signing in. */
  ensure: () => Promise<void>;
  signIn: () => Promise<Session>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
};

/** Remembers who gave the permission: the next person at this computer has not given it. */
const ALLOWED_BY = "external-allowed-by";

const SessionContext = createContext<SessionContextValue | null>(null);

export function useSession(): SessionContextValue {
  const value = use(SessionContext);
  if (!value) throw new Error("SessionProvider is missing");
  return value;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [known, setSession] = useState<Session | null>();
  const session = known ?? null;
  const [allowedBy, setAllowedBy] = useState(() => localStorage.getItem(ALLOWED_BY));
  const hasSession = session !== null;
  const account = session?.email ?? session?.displayName ?? session?.isGuest;
  const refresh = useCallback(() => api.getSession().then(setSession), []);

  useEffect(() => {
    // Voices can be listened to without a session, so a failure here is not shown.
    const refreshQuietly = () => void refresh().catch(() => {});
    refreshQuietly();
    return onAppEvent("changed", refreshQuietly);
  }, [refresh]);

  const value = useMemo(
    () => ({
      session,
      isSignedIn: session !== null && !session.isGuest,
      isLoaded: known !== undefined,
      account,
      allowExternal: account !== undefined && allowedBy === String(account),
      setAllowExternal: (isAllowed: boolean) => {
        const person = isAllowed ? String(account) : "";
        localStorage.setItem(ALLOWED_BY, person);
        setAllowedBy(person);
      },
      refresh,
      ensure: async () => {
        if (!hasSession) setSession(await api.startSession());
      },
      signIn: async () => {
        const session = await api.signIn();
        setSession(session);
        return session;
      },
      signOut: async () => {
        await api.signOut();
        setSession(null);
      },
      deleteAccount: async () => {
        await api.deleteAccount();
        setSession(null);
      },
    }),
    [known, session, hasSession, account, allowedBy, refresh],
  );

  return <SessionContext value={value}>{children}</SessionContext>;
}
