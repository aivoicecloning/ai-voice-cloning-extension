import { useEffect, useEffectEvent, type ReactNode } from "react";
import { Dialog } from "@/components/dialog";
import { useSession } from "./session";
import { SignInButtons } from "./sign-in-buttons";

type Props = { title: string; children?: ReactNode; onSignedIn: () => void; onClose: () => void };

/** Opens when a guest presses something that needs an account. */
export function SignInDialog({ title, children, onSignedIn, onClose }: Props) {
  const { isSignedIn } = useSession();
  const proceed = useEffectEvent(onSignedIn);

  useEffect(() => {
    if (isSignedIn) proceed();
  }, [isSignedIn]);

  return (
    <Dialog title={title} onClose={onClose} className="w-[min(26rem,calc(100vw-2rem))]">
      {children}
      <div className="mt-6 grid justify-items-center gap-3">
        <SignInButtons />
      </div>
    </Dialog>
  );
}
