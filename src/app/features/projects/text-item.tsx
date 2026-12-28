import { useTranslations } from "use-intl";
import { useState } from "react";
import { NameField } from "@/components/name-field";
import { RowActions } from "@/components/row-actions";
import { NAME_LENGTH, type SavedText } from "@/lib/api";
import { titleOf } from "./title-of";

type Props = {
  text: SavedText;
  isOpened: boolean;
  isSelected: boolean;
  onToggle: () => void;
  onOpen: () => void;
  onRename: (name: string) => Promise<unknown>;
  onDelete: () => void;
};

/** A text in the list of a project. Its recordings are shown only below the editor. */
export function TextItem({ text, isOpened, isSelected, onToggle, onOpen, onRename, onDelete }: Props) {
  const t = useTranslations("projects");
  const [isRenaming, setIsRenaming] = useState(false);
  const title = titleOf(text);

  return (
    <li
      className={`group/row flex items-center rounded-lg pe-1 text-[15px] transition-colors hover:bg-accent-soft ${isOpened ? "bg-accent-soft font-medium" : ""}`}
    >
      <label className="flex size-10 shrink-0 items-center justify-center">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={onToggle}
          aria-label={title}
          className="size-4 accent-accent"
        />
      </label>
      {isRenaming ? (
        <NameField name={title} maxLength={NAME_LENGTH} onSave={onRename} onClose={() => setIsRenaming(false)} />
      ) : (
        <button
          type="button"
          onClick={onOpen}
          aria-current={isOpened || undefined}
          title={title}
          className="min-h-10 min-w-0 flex-1 truncate pe-1 text-start"
        >
          <bdi>{title}</bdi>
        </button>
      )}
      <RowActions
        name={title}
        isRenaming={isRenaming}
        onRename={() => setIsRenaming(true)}
        deletion={{ label: t("deleteText"), onDelete }}
      />
    </li>
  );
}
