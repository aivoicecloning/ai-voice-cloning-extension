import { useEffect, useState } from "react";
import { useTranslations } from "use-intl";
import { secondaryButton } from "@/components/styles";
import { Footer } from "@/features/footer";
import { Header } from "@/features/header";
import { useSession } from "@/features/session/session";
import { api } from "@/lib/api";
import { useErrorText } from "@/lib/use-error-text";
import { useLoad, useReloadOnChange } from "@/lib/use-load";
import type { Locale } from "@/shared/locales";
import type { Draft } from "@/shared/protocol";
import { Workspace } from "./workspace";

type Props = { draft: Draft | null; onLocale: (locale: Locale) => void };

export function ProjectsApp({ draft, onLocale }: Props) {
  const t = useTranslations("studio");
  const errorText = useErrorText();
  const { account } = useSession();
  const { data: projects, error, reload } = useLoad(api.getProjects);
  const [actionBar, setActionBar] = useState<HTMLElement | null>(null);
  const [tokens, setTokens] = useState<HTMLElement | null>(null);
  useReloadOnChange(reload);

  useEffect(() => {
    void reload();
  }, [account, reload]);

  return (
    <div className="flex h-dvh flex-col">
      {/* Everything scrolls here. Its height is known to the projects on a wide screen: they take all of it. */}
      <div className="@container-size relative min-h-0 flex-1 scroll-pt-20 overflow-y-auto motion-safe:scroll-smooth">
        <Header tokensRef={setTokens} onLocale={onLocale} />
        <main className="mx-auto w-full max-w-6xl px-3 py-2 lg:px-6 lg:py-4">
          {!projects && error !== undefined && (
            <div className="grid justify-items-start gap-4">
              <p role="alert">{errorText(error)}</p>
              <button type="button" onClick={() => void reload()} className={secondaryButton}>
                {t("retry")}
              </button>
            </div>
          )}
          {projects && (
            <Workspace projects={projects} start={draft} slots={{ actionBar, tokens }} onProjectsChange={reload} />
          )}
        </main>
      </div>
      <div ref={setActionBar} />
      <Footer />
    </div>
  );
}
