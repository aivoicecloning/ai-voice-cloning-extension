import { useEffect, useRef, useState, type MouseEvent, type SyntheticEvent } from "react";
import { useTranslations } from "use-intl";
import { Icon } from "@/components/icons";
import { Spinner } from "@/components/spinner";
import { dialogFrame, secondaryButton } from "@/components/styles";

/**
 * Opens at the click on "Buy", over whatever the button is in. The payment system needs several seconds, and until then
 * the person can go back.
 */
export function PreparingPayment({ onCancel }: { onCancel: () => void }) {
  const t = useTranslations("pricing");
  const tDialog = useTranslations("dialog");
  const ref = useRef<HTMLDialogElement>(null);

  /** The second half of a double click on "Buy" can land on the button to cancel. */
  const [openedAt] = useState(() => performance.now());
  const isAccidental = (event: MouseEvent) => event.detail > 1 || (event.detail > 0 && event.timeStamp - openedAt < 500);

  useEffect(() => ref.current!.showModal(), []);

  /**
   * A window closed by the browser is reported only with the next frame, and until then the payment page could still open.
   * Closing gives the focus back to the button that was clicked.
   */
  function cancel(event: SyntheticEvent) {
    event.preventDefault();
    ref.current!.close();
    onCancel();
  }

  return (
    <dialog
      ref={ref}
      onCancel={cancel}
      onClose={onCancel}
      aria-label={t("preparing")}
      className={`${dialogFrame} w-[min(26rem,calc(100vw-2rem))]`}
    >
      <div className="grid justify-items-center text-center">
        <span className="relative grid place-items-center text-accent">
          <Spinner className="size-16" strokeWidth={1.5} />
          <Icon name="card" className="absolute size-7" />
        </span>
        <h2 className="mt-4 text-xl font-semibold text-balance">{t("preparing")}</h2>
        <p className="mt-2 text-muted">{t("preparingHint")}</p>
        <button
          type="button"
          onClick={(event) => {
            if (!isAccidental(event)) cancel(event);
          }}
          // Enter that is still held down lands here too.
          onKeyDown={(event) => {
            if (event.repeat) event.preventDefault();
          }}
          className={`${secondaryButton} mt-6 min-w-40`}
        >
          {tDialog("cancel")}
        </button>
      </div>
    </dialog>
  );
}
