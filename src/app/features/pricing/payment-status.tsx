import { useEffect, useEffectEvent, useState } from "react";
import { useTranslations } from "use-intl";
import { Icon } from "@/components/icons";
import { card, iconButton, primaryButton } from "@/components/styles";
import { useSession } from "@/features/session/session";
import { api, ApiError, type Order } from "@/lib/api";

const CHECK_EVERY_MS = 2000;
const CHECKS = 30;
/** The person has left without paying, or so it seems. The order is still checked. */
const CHECKS_WHEN_UNPAID = 2;
const PRAISE_FOR_MS = 10_000;

type State = "checking" | "paid" | "unpaid" | "late";

type Props = { orderId: string; isUnpaid: boolean; onBuy: () => void; onClose: () => void };

const pause = () => new Promise((resolve) => setTimeout(resolve, CHECK_EVERY_MS));

/** Reports what became of the payment. Whether it is paid is known only to the website. */
export function PaymentStatus({ orderId, isUnpaid, onBuy, onClose }: Props) {
  const t = useTranslations("pricing");
  const tAccount = useTranslations("account");
  const tDialog = useTranslations("dialog");
  const { refresh } = useSession();
  const [state, setState] = useState<State>("checking");
  const [tokens, setTokens] = useState(0);

  const show = useEffectEvent((next: State, order?: Order) => {
    setState(next);
    if (!order) return;
    setTokens(order.tokens);
    void refresh().catch(() => {});
  });
  const close = useEffectEvent(onClose);

  useEffect(() => {
    let isLeft = false;

    async function check() {
      for (let number = 0; number < (isUnpaid ? CHECKS_WHEN_UNPAID : CHECKS); number++) {
        if (number > 0) await pause();
        if (isLeft) return;
        let order: Order;
        try {
          order = await api.getOrder(orderId);
        } catch (reason) {
          // Another person has signed in meanwhile.
          if (reason instanceof ApiError && ["not_found", "sign_in_required"].includes(reason.code)) {
            if (!isLeft) close();
            return;
          }
          continue;
        }
        if (isLeft) return;
        if (order.state === "paid") return show("paid", order);
        if (order.state === "refused") return show("unpaid");
      }
      if (!isLeft) show(isUnpaid ? "unpaid" : "late");
    }

    void check();
    return () => {
      isLeft = true;
    };
  }, [orderId, isUnpaid]);

  useEffect(() => {
    if (state !== "paid") return;
    const timer = setTimeout(() => close(), PRAISE_FOR_MS);
    return () => clearTimeout(timer);
  }, [state]);

  return (
    // In a narrow window the button that makes speech is at the bottom and must stay in sight.
    <div
      role="status"
      className={`${card} fixed inset-x-3 top-3 z-40 mx-auto flex max-w-sm items-center gap-4 p-4 shadow-xl lg:start-4 lg:top-auto lg:bottom-14 lg:mx-0 ${state === "paid" ? "border-accent!" : ""}`}
    >
      <span
        className={`flex size-11 shrink-0 items-center justify-center rounded-full ${state === "unpaid" ? "bg-record text-on-record" : state === "paid" ? "bg-accent text-on-accent" : "bg-accent-soft text-accent"}`}
      >
        <Icon
          name={state === "paid" ? "save" : state === "unpaid" ? "close" : "token"}
          className={`size-6 ${state === "checking" ? "animate-pulse" : ""}`}
        />
      </span>
      <div className="min-w-0 flex-1">
        {state === "paid" && <p className="text-lg font-semibold">{t("tokens", { tokens })}</p>}
        <p>{t(state)}</p>
        {state === "unpaid" && (
          <button type="button" onClick={onBuy} className={`${primaryButton} mt-3`}>
            {tAccount("buy")}
          </button>
        )}
      </div>
      <button type="button" onClick={onClose} aria-label={tDialog("close")} className={`${iconButton} self-start`}>
        <Icon name="close" />
      </button>
    </div>
  );
}
