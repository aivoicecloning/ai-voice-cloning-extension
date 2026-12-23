import { useTranslations } from "use-intl";
import { useState, type FormEvent } from "react";
import { Dialog } from "@/components/dialog";
import { field, primaryButton } from "@/components/styles";
import { useErrorText } from "@/lib/use-error-text";

type Props = { title: string; action: string; name?: string; onSave: (name: string) => Promise<void>; onClose: () => void };

/** Asks for the name of a new or an existing project. */
export function NameDialog({ title, action, name, onSave, onClose }: Props) {
  const t = useTranslations("projects");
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
          {t("name")}
          <input
            name="name"
            required
            pattern=".*\S.*"
            maxLength={60}
            defaultValue={name}
            placeholder={t("namePlaceholder")}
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
