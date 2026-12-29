import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "use-intl";
import { Dialog } from "@/components/dialog";
import { field, primaryButton } from "@/components/styles";
import { PersonalDataCheckbox } from "@/features/session/personal-data";
import { useSession } from "@/features/session/session";
import { SignInButtons } from "@/features/session/sign-in-buttons";
import { api, ApiError } from "@/lib/api";
import { useErrorText } from "@/lib/use-error-text";
import { useLoad } from "@/lib/use-load";
import { openPayment } from "@/lib/view";
import { LEGAL_VERSION } from "@/shared/config";
import { sitePath } from "@/shared/locales";
import { PlanPicker } from "./plan-picker";
import { isSubscription, suggestCurrency, type Choice } from "./plans";
import { PreparingPayment } from "./preparing-payment";

/** With another address the payment will go through. */
const isAboutEmail = (error: unknown) =>
  error instanceof ApiError && ["email_invalid", "email_refused"].includes(error.code);

/** Another plan or promo code has to be chosen. */
const isAboutPlan = (error: unknown) =>
  error instanceof ApiError && ["promo_refused", "promo_not_allowed", "already_subscribed"].includes(error.code);

/** Together, so that the prices do not change before the eyes. They are shown even if the country is not known. */
async function loadOffers() {
  const [packages, region] = await Promise.all([api.getPackages(), api.getRegion().catch(() => null)]);
  return { packages, country: region?.country };
}

/** A plan is chosen, the person signs in if needed, and the page where the card is entered opens by itself. */
export function Paywall({ onClose }: { onClose: () => void }) {
  const t = useTranslations("pricing");
  const tAccount = useTranslations("account");
  const locale = useLocale();
  const errorText = useErrorText();
  const { session, isSignedIn } = useSession();
  const { data: offers, error: loadError } = useLoad(loadOffers);
  const [chosen, setChosen] = useState<Choice>();
  const [isEmailNeeded, setIsEmailNeeded] = useState(false);
  const [step, setStep] = useState<"signing-in" | "preparing">();
  const [error, setError] = useState<unknown>();
  /** Counts the purchases and the cancellations. What comes of anything but the last one is of no interest any more. */
  const attempt = useRef(0);

  async function buy(choice: Choice, email?: string) {
    const number = ++attempt.current;
    const isCancelled = () => number !== attempt.current;
    setChosen(choice);
    setError(undefined);
    if (!session || !isSignedIn) {
      setStep("signing-in");
      return;
    }
    try {
      // Telegram does not give an email address, and the receipt needs one.
      if (session.email || email) {
        setStep("preparing");
        const { orderId, url } = await api.createOrder({
          ...choice,
          returnPath: sitePath(locale, "/app"),
          email,
          locale,
          termsVersion: LEGAL_VERSION,
          agreement: t.markup("agreement", { terms: (text) => text, refund: (text) => text }),
        });
        if (isCancelled()) return;
        await openPayment(orderId, url);
        onClose();
        return;
      }
      setIsEmailNeeded(true);
    } catch (reason) {
      if (isCancelled()) return;
      setError(reason);
      // A failure of another kind leaves the form open, so that the address is not typed again.
      setIsEmailNeeded((isNeeded) => (isNeeded && !isAboutPlan(reason)) || isAboutEmail(reason));
    }
    setStep(undefined);
  }

  const proceed = useEffectEvent(() => {
    if (step === "signing-in" && chosen) void buy(chosen);
  });
  useEffect(() => {
    if (isSignedIn) proceed();
  }, [isSignedIn]);

  /** Leads back to where "Buy" was clicked. */
  function cancel() {
    attempt.current++;
    setStep(undefined);
  }

  /** Whoever leaves while signing in does not want to pay any more. */
  function close() {
    attempt.current++;
    onClose();
  }

  function submitEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void buy(chosen!, String(new FormData(event.currentTarget).get("email")).trim());
  }

  const preparing = step === "preparing" && <PreparingPayment onCancel={cancel} />;

  const alert = error !== undefined && (
    <p role="alert" className="mt-4 text-record">
      {errorText(error)}
    </p>
  );

  if (step === "signing-in") {
    return (
      <Dialog key="sign-in" title={t("signInFirst")} onClose={close} className="w-[min(26rem,calc(100vw-2rem))]">
        <div className="mt-6 grid justify-items-center gap-3">
          <SignInButtons />
        </div>
      </Dialog>
    );
  }

  if (isEmailNeeded) {
    return (
      <>
        <Dialog key="email" title={tAccount("buy")} onClose={close} className="w-[min(26rem,calc(100vw-2rem))]">
          <form onSubmit={submitEmail} className="mt-5 grid gap-5">
            <label className="grid gap-1.5 text-[15px]">
              {t("email")}
              <input
                name="email"
                type="email"
                defaultValue={session?.email ?? undefined}
                autoComplete="email"
                required
                maxLength={254}
                autoFocus
                dir="ltr"
                className={field}
              />
            </label>
            <PersonalDataCheckbox />
            <button type="submit" className={primaryButton}>
              {t(chosen && isSubscription(chosen.packageId) ? "subscribe" : "buy")}
            </button>
          </form>
          {alert}
        </Dialog>
        {preparing}
      </>
    );
  }

  return (
    <>
      <Dialog key="packages" title={tAccount("buy")} onClose={close} className="w-[min(50rem,calc(100vw-1.5rem))] max-sm:p-4">
        {alert}
        {loadError !== undefined && !offers ? (
          <p role="alert" className="mt-6 text-record">
            {errorText(loadError)}
          </p>
        ) : (
          <div className="mt-6">
            {offers ? (
              <PlanPicker
                packages={offers.packages}
                suggestedCurrency={suggestCurrency(locale, offers.country)}
                initial={chosen}
                onBuy={(choice) => void buy(choice)}
              />
            ) : (
              <div className="h-96 animate-pulse rounded-2xl bg-accent-soft" />
            )}
          </div>
        )}
      </Dialog>
      {preparing}
    </>
  );
}
