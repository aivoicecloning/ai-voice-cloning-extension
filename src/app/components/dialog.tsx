import { useTranslations } from "use-intl";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { Icon } from "./icons";
import { iconButton } from "./styles";

type Props = { title: string; className: string; onClose: () => void; children: ReactNode };

/** Open for as long as it is rendered. */
export function Dialog({ title, className, onClose, children }: Props) {
  const t = useTranslations("dialog");
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => ref.current!.showModal(), []);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby={titleId}
      className={`m-auto max-h-[92dvh] rounded-3xl bg-surface p-6 text-ink sm:p-8 ${className}`}
    >
      <div className="flex items-center justify-between gap-4">
        <h2 id={titleId} className="text-2xl font-semibold">
          {title}
        </h2>
        <button type="button" onClick={() => ref.current!.close()} aria-label={t("close")} className={iconButton}>
          <Icon name="close" />
        </button>
      </div>
      {children}
    </dialog>
  );
}
