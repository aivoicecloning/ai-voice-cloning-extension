import { useState } from "react";
import { useLocale, useTranslations } from "use-intl";
import { useConfirm } from "@/components/confirm";
import { Dropdown } from "@/components/dropdown";
import { Icon } from "@/components/icons";
import { field, secondaryButton } from "@/components/styles";
import { useErrorText } from "@/lib/use-error-text";
import { CONTACT_EMAIL, FREE_LIMITS, SITE_URL } from "@/shared/config";
import { view } from "@/lib/view";
import { sitePath, type Locale } from "@/shared/locales";
import { LanguageSelect } from "../language-select";
import { usePaywall } from "../pricing/paywall-provider";
import { ExternalConsent } from "./external-consent";
import { useSession } from "./session";
import { SignInButtons } from "./sign-in-buttons";
import { Subscription } from "./subscription";

const item = "rounded-lg px-2 py-2 text-start transition-colors hover:bg-accent-soft";
const SITE_PAGES = [
  { key: "contact", path: "/account/support" },
  { key: "terms", path: "/terms" },
  { key: "acceptableUse", path: "/acceptable-use" },
  { key: "refund", path: "/refund" },
  { key: "privacy", path: "/privacy" },
] as const;

export function AccountMenu({ onLocale }: { onLocale: (locale: Locale) => void }) {
  const t = useTranslations("account");
  const locale = useLocale() as Locale;
  const tNav = useTranslations("nav");
  const tPortal = useTranslations("portal");
  const openPaywall = usePaywall();
  const errorText = useErrorText();
  const { session, isSignedIn, signOut, deleteAccount } = useSession();
  const [confirm, confirmDialog] = useConfirm();
  const [error, setError] = useState<unknown>();

  const onSite = (path: string) => ({ href: SITE_URL + sitePath(locale, path), target: "_blank", rel: "noreferrer" });

  return (
    <>
      <Dropdown label={t("title")} trigger={<Icon name="user" />}>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
          {session && isSignedIn ? (
            <div>
              <p className="font-medium">{session.displayName}</p>
              {session.email && <p className="truncate text-sm text-muted">{session.email}</p>}
              <p className="mt-2 text-lg font-semibold tabular-nums">{t("balance", { tokens: session.balance })}</p>
            </div>
          ) : (
            <>
              <p className="text-[15px]">{t("guest", { tokens: FREE_LIMITS.signUpTokens })}</p>
              <SignInButtons />
            </>
          )}
          {session?.subscription && (
            <>
              <Subscription {...session.subscription} confirm={confirm} />
              <a {...onSite("/account/subscriptions")} className={secondaryButton}>
                {t("manageSubscription")}
              </a>
            </>
          )}
          {/* The tab has it in the header. */}
          {view === "panel" && (
            <div className="grid gap-1 text-sm text-muted">
              {tNav("language")}
              <LanguageSelect onLocale={onLocale} className={`${field} text-base text-ink`} />
            </div>
          )}
          {isSignedIn && <ExternalConsent />}
          {session && (
            <div className="-mx-2 flex flex-col border-t border-line pt-3 text-[15px]">
              <button type="button" data-closes onClick={openPaywall} className={item}>
                {t("buy")}
              </button>
              {isSignedIn && (
                <a {...onSite("/account/keys")} className={item}>
                  {tPortal("keys")} · MCP
                </a>
              )}
              {session.isAdmin && (
                <a {...onSite("/admin")} className={item}>
                  {t("analytics")}
                </a>
              )}
              <a {...onSite("/settings")} className={item}>
                {t("settings")}
              </a>
              {isSignedIn && (
                <button type="button" onClick={() => void signOut().catch(setError)} className={item}>
                  {t("signOut")}
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  confirm({
                    title: t("delete"),
                    text: t("deleteConfirm"),
                    onConfirm: () => void deleteAccount().catch(setError),
                  })
                }
                className={`${item} text-record`}
              >
                {t("delete")}
              </button>
            </div>
          )}
          <div className="-mx-2 flex flex-col border-t border-line pt-3 text-[15px]">
            {SITE_PAGES.map(({ key, path }) => (
              <a key={key} {...onSite(path)} className={item}>
                {t(key)}
              </a>
            ))}
            {CONTACT_EMAIL && (
              <a href={`mailto:${CONTACT_EMAIL}?subject=Report%20Abuse%20%2F%20Takedown`} className={item}>
                {t("reportAbuse")}
              </a>
            )}
          </div>
          {error !== undefined && (
            <p role="alert" className="text-sm text-record">
              {errorText(error)}
            </p>
          )}
        </div>
      </Dropdown>
      {confirmDialog}
    </>
  );
}
