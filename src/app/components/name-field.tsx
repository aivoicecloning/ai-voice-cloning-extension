import { useTranslations } from "use-intl";
import { useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useErrorText } from "@/lib/use-error-text";

type Props = {
  /** The present name, empty for something new. Of one that is too long only the beginning is offered. */
  name: string;
  /** Says what to type when there is no name yet. */
  placeholder?: string;
  maxLength: number;
  onSave: (name: string) => Promise<unknown>;
  onClose: () => void;
  className?: string;
};

/**
 * Takes the place of a name while it is being changed. What was typed is saved when the focus leaves the field, and also
 * with Enter. Escape keeps the old name, and so does an empty field.
 */
export function NameField({ name, placeholder, maxLength, onSave, onClose, className = "" }: Props) {
  const t = useTranslations("projects");
  const errorText = useErrorText();
  const input = useRef<HTMLInputElement>(null);
  const [opener] = useState(() => document.activeElement);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<unknown>();
  // The field has only one line.
  const present = name.replace(/\s+/g, " ").slice(0, maxLength).trim();

  useLayoutEffect(() => {
    input.current!.focus();
    input.current!.select();
  }, []);

  async function save(typed: string) {
    if (isSaving) return;
    if (!typed || typed === present) {
      onClose();
      return;
    }
    setIsSaving(true);
    setError(undefined);
    try {
      await onSave(typed);
      onClose();
    } catch (reason) {
      setError(reason);
      setIsSaving(false);
    }
  }

  /** The button that was pressed gets the focus back. */
  function leave() {
    if (opener instanceof HTMLElement) opener.focus();
    input.current!.blur();
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    leave();
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
    // The menu around the field stays open.
    event.preventDefault();
    event.currentTarget.value = present;
    leave();
  }

  return (
    <form onSubmit={onSubmit} className={`grid min-w-0 flex-1 content-center ${className}`}>
      {/* The words stay where they were, the frame goes around them. */}
      <input
        ref={input}
        aria-label={placeholder ?? `${t("rename")}: ${name}`}
        placeholder={placeholder}
        defaultValue={present}
        maxLength={maxLength}
        readOnly={isSaving}
        aria-invalid={error !== undefined}
        autoComplete="off"
        enterKeyHint="done"
        onBlur={(event) => void save(event.currentTarget.value.trim())}
        onKeyDown={onKeyDown}
        className="-my-1 -ms-2 h-8 w-[calc(100%+0.5rem)] rounded-lg px-2 text-left -outline-offset-2 [unicode-bidi:plaintext] focus:bg-surface aria-invalid:outline-2 aria-invalid:outline-record rtl:text-right"
      />
      {error !== undefined && (
        <p role="alert" className="mt-1 text-sm font-normal text-record">
          {errorText(error)}
        </p>
      )}
    </form>
  );
}
