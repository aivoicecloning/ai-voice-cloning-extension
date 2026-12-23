import { useState, type ReactNode } from "react";
import { useTranslations } from "use-intl";
import { Dialog } from "./dialog";
import { dangerButton, secondaryButton } from "./styles";

type Question = { title: string; text: string; onConfirm: () => void };

/** Returns a function that asks before something is deleted, and the window to render. */
export function useConfirm(): [ask: (question: Question) => void, dialog: ReactNode] {
  const t = useTranslations("projects");
  const [question, setQuestion] = useState<Question>();
  const close = () => setQuestion(undefined);

  const dialog = question && (
    <Dialog title={question.title} onClose={close} className="w-[min(26rem,calc(100vw-2rem))]">
      <p className="mt-4">{question.text}</p>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <button type="button" onClick={close} className={secondaryButton}>
          {t("cancel")}
        </button>
        <button
          type="button"
          onClick={() => {
            close();
            question.onConfirm();
          }}
          className={dangerButton}
        >
          {question.title}
        </button>
      </div>
    </Dialog>
  );
  return [setQuestion, dialog];
}
