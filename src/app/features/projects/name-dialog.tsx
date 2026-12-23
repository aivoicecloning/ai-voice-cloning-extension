import { useState, type FormEvent } from "react";
import { Dialog } from "@/components/dialog";
import { field, primaryButton } from "@/components/styles";
import { useErrorText } from "@/lib/use-error-text";

export const NAME_LENGTH = 60;

type Props = {
  title: string;
  /** What the name is of. */
  label: string;
  placeholder: string | undefined;
  action: string;
  name: string | undefined;
  onSave: (name: string) => Promise<void>;
  onClose: () => void;
};

/** Asks for the name of a project or of a text. */
export function NameDialog({ title, label, placeholder, action, name, onSave, onClose }: Props) {
  const errorText = useErrorText();
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<unknown>();

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    try {
      await onSave(String(new FormData(event.currentTarget).get("name")).trim());
      onClose();
    } catch (reason) {
      setError(reason);
      setIsSaving(false);
    }
  }

  return (
    <Dialog title={title} onClose={onClose} className="w-[min(26rem,calc(100vw-2rem))]">
      <form onSubmit={save} className="mt-5 grid gap-5">
        <label className="grid gap-1.5 text-[15px]">
          {label}
          <input
            name="name"
            required
            pattern=".*\S.*"
            maxLength={NAME_LENGTH}
            defaultValue={name}
            placeholder={placeholder}
            autoFocus
            className={field}
          />
        </label>
        {error !== undefined && (
          <p role="alert" className="text-record">
            {errorText(error)}
          </p>
        )}
        <button type="submit" disabled={isSaving} className={primaryButton}>
          {action}
        </button>
      </form>
    </Dialog>
  );
}
