import { useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "use-intl";
import { Dialog } from "@/components/dialog";
import { card, field, primaryButton } from "@/components/styles";
import { useSession } from "@/features/session/session";
import { api, ApiError } from "@/lib/api";
import { useErrorText } from "@/lib/use-error-text";
import { useLoad } from "@/lib/use-load";
import { openPayment } from "@/lib/view";
import { findBestValue, PackageCard } from "./package-card";

/** With another address the payment will go through. */
const isAboutEmail = (error: unknown) =>
  error instanceof ApiError && ["email_invalid", "email_refused"].includes(error.code);

/** A package is chosen, the person signs in if needed, and the page where the card is entered opens by itself. */
export function Paywall({ onClose }: { onClose: () => void }) {
  const t = useTranslations("pricing");
  const tAccount = useTranslations("account");
  const locale = useLocale();
  const errorText = useErrorText();
  const { session, isSignedIn, signIn } = useSession();
  const { data: packages, error: loadError } = useLoad(api.getPackages);
  const [chosenId, setChosenId] = useState<string>();
  const [isEmailNeeded, setIsEmailNeeded] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<unknown>();

  async function buy(packageId: string, email?: string) {
    setChosenId(packageId);
    setIsBusy(true);
    setError(undefined);
    try {
      const person = session && isSignedIn ? session : await signIn();
      // Telegram does not give an email address, and the receipt needs one.
      if (person.email || email) {
        await openPayment({ packageId, email, locale });
        onClose();
        return;
      }
      setIsEmailNeeded(true);
    } catch (reason) {
      setError(reason);
      // A failure of another kind leaves the form open, so that the address is not typed again.
      setIsEmailNeeded((isNeeded) => isNeeded || isAboutEmail(reason));
    }
    setIsBusy(false);
  }

  function submitEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void buy(chosenId!, String(new FormData(event.currentTarget).get("email")).trim());
  }

  const alert = error !== undefined && (
    <p role="alert" className="mt-4 text-record">
      {errorText(error)}
    </p>
  );

  if (isEmailNeeded) {
    return (
      <Dialog key="email" title={tAccount("buy")} onClose={onClose} className="w-[min(26rem,calc(100vw-2rem))]">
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
          <button type="submit" disabled={isBusy} className={primaryButton}>
            {t("buy")}
          </button>
        </form>
        {alert}
      </Dialog>
    );
  }

  const bestValue = packages && findBestValue(packages);
  return (
    <Dialog key="packages" title={tAccount("buy")} onClose={onClose} className="w-[min(50rem,calc(100vw-1.5rem))] max-sm:p-4">
      <p className="mt-2 text-muted">{t("once")}</p>
      {alert}
      {loadError !== undefined && !packages ? (
        <p role="alert" className="mt-6 text-record">
          {errorText(loadError)}
        </p>
      ) : (
        <ul className="mt-7 grid gap-5 sm:grid-cols-3 sm:gap-4">
          {packages?.map((offer) => (
            <PackageCard
              key={offer.id}
              offer={offer}
              isBestValue={offer.id === bestValue}
              isBusy={isBusy && offer.id === chosenId}
              isDisabled={isBusy}
              onBuy={() => void buy(offer.id)}
            />
          )) ?? [1, 2, 3].map((number) => <li key={number} className={`${card} h-30 animate-pulse sm:h-64`} />)}
        </ul>
      )}
    </Dialog>
  );
}
