import { useTranslations } from "use-intl";
import { useEffect, useEffectEvent } from "react";
import { Dialog } from "@/components/dialog";
import { FREE_LIMITS } from "@/shared/config";
import { useSession } from "./session";
import { SignInButtons } from "./sign-in-buttons";

type Props = { cost: number; onSignedIn: () => void; onClose: () => void };

/** The last step before the first recording, which then starts by itself. */
export function SignInDialog({ cost, onSignedIn, onClose }: Props) {
  const t = useTranslations("signIn");
  const { isSignedIn } = useSession();
  const proceed = useEffectEvent(onSignedIn);

  useEffect(() => {
    if (isSignedIn) proceed();
  }, [isSignedIn]);

  return (
    <Dialog title={t("title")} onClose={onClose} className="w-[min(26rem,calc(100vw-2rem))]">
      <p className="mt-4">{t("lead")}</p>
      <p className="mt-2 mb-6 text-muted">{t("tokens", { free: FREE_LIMITS.signUpTokens, cost })}</p>
      <div className="grid justify-items-center gap-3">
        <SignInButtons />
      </div>
    </Dialog>
  );
}
