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
  allowExternal: (isAllowed: boolean) => Promise<void>;
  refresh: () => Promise<void>;
  /** The shortest way, without the choice, is for those who are in the middle of something. */
  signIn: (canChooseAccount: boolean) => Promise<Session>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
};

/** Version 0.0.1 kept here who had allowed the partner service. Now the account keeps it. */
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
  const account = session?.email ?? session?.displayName ?? session?.isGuest;
  const refresh = useCallback(() => api.getSession().then(setSession), []);

  useEffect(() => {
    // Voices can be listened to without a session, so a failure here is not shown.
    const refreshQuietly = () => void refresh().catch(() => {});
    refreshQuietly();
    return onAppEvent("changed", refreshQuietly);
  }, [refresh]);

  useEffect(() => {
    if (account === undefined || localStorage.getItem(ALLOWED_BY) !== String(account)) return;
    // The next start tries again after a failure.
    void api.allowExternal(true).then((next) => {
      localStorage.removeItem(ALLOWED_BY);
      setSession(next);
    }, () => {});
  }, [account]);

  const value = useMemo(
    () => ({
      session,
      isSignedIn: session !== null && !session.isGuest,
      isLoaded: known !== undefined,
      account,
      allowExternal: async (isAllowed: boolean) => setSession(await api.allowExternal(isAllowed)),
      refresh,
      signIn: async (canChooseAccount: boolean) => {
        const session = await api.signIn(canChooseAccount);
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
    [known, session, account, refresh],
  );

  return <SessionContext value={value}>{children}</SessionContext>;
}
