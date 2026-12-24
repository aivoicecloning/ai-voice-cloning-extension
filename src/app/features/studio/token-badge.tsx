import { useTranslations } from "use-intl";
import { Icon } from "@/components/icons";
import { usePaywall } from "@/features/pricing/paywall-provider";
import { useSession } from "@/features/session/session";
import { FREE_LIMITS } from "@/shared/config";

type Props = {
  /** Missing until there is a voice to speak with. */
  cost: number | undefined;
};

/** What the recording costs and how many tokens there are. */
export function TokenBadge({ cost }: Props) {
  const t = useTranslations("studio");
  const tAccount = useTranslations("account");
  const openPaywall = usePaywall();
  const { session, isSignedIn, isLoaded } = useSession();
  if (!isLoaded) return null;

  const tokens = session && isSignedIn ? session.balance : FREE_LIMITS.signUpTokens;
  const isEnough = (cost ?? 0) <= tokens;
  return (
    <p className="flex items-center gap-3 rounded-full border border-line bg-surface py-1 ps-1 pe-1 text-sm whitespace-nowrap tabular-nums lg:ps-4">
      <span className={`max-lg:hidden ${isEnough ? "text-muted" : "text-record"}`}>
        {cost === undefined ? t("chooseVoice") : t("cost", { tokens: cost })}
      </span>
      <button
        type="button"
        title={tAccount("buy")}
        onClick={openPaywall}
        className={`flex items-center gap-1.5 rounded-full py-1.5 ps-2 pe-3 font-semibold transition-colors ${isEnough ? "bg-accent-soft text-accent hover:bg-accent hover:text-on-accent" : "bg-record text-on-record hover:bg-record/85"}`}
      >
        <Icon name="token" className="size-4" />
        {t(isSignedIn ? "balance" : "freeTokens", { tokens })}
      </button>
    </p>
  );
}
