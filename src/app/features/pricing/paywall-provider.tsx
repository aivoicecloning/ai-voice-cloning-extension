import { createContext, use, useCallback, useEffect, useState, type ReactNode } from "react";
import { onAppEvent } from "@/lib/worker";
import { PaymentStatus } from "./payment-status";
import { Paywall } from "./paywall";

const PaywallContext = createContext<(() => void) | null>(null);

/** Opens the window where tokens are bought. */
export function usePaywall(): () => void {
  const open = use(PaywallContext);
  if (!open) throw new Error("PaywallProvider is missing");
  return open;
}

export function PaywallProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [payment, setPayment] = useState<{ orderId: string; isUnpaid: boolean }>();
  const open = useCallback(() => {
    setPayment(undefined);
    setIsOpen(true);
  }, []);

  useEffect(
    () => onAppEvent("payment-left", ({ orderId, isUnpaid }) => setPayment({ orderId, isUnpaid })),
    [],
  );

  return (
    <PaywallContext value={open}>
      {children}
      {payment && <PaymentStatus key={payment.orderId} {...payment} onBuy={open} onClose={() => setPayment(undefined)} />}
      {isOpen && <Paywall onClose={() => setIsOpen(false)} />}
    </PaywallContext>
  );
}
