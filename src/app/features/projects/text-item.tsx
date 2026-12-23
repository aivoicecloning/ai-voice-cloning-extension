import { useTranslations } from "use-intl";
import type { SavedText } from "@/lib/api";
import { RowActions } from "./row-actions";
import { titleOf } from "./title-of";

type Props = {
  text: SavedText;
  isOpened: boolean;
  isSelected: boolean;
  onToggle: () => void;
  onOpen: () => void;
  onRename: () => void;
  onDelete: () => void;
};

/** A text in the list of a project. Its recordings are shown only below the editor. */
export function TextItem({ text, isOpened, isSelected, onToggle, onOpen, onRename, onDelete }: Props) {
  const t = useTranslations("projects");
  const title = titleOf(text);

  return (
    <li className="group/row flex items-center rounded-lg pe-1 transition-colors hover:bg-accent-soft has-aria-current:bg-accent-soft">
      <label className="flex size-10 shrink-0 items-center justify-center">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={onToggle}
          aria-label={title}
          className="size-4 accent-accent"
        />
      </label>
      <button
        type="button"
        onClick={onOpen}
        aria-current={isOpened || undefined}
        title={title}
        className="min-h-10 min-w-0 flex-1 truncate pe-1 text-start text-[15px] aria-current:font-medium"
      >
        <bdi>{title}</bdi>
      </button>
      <RowActions name={title} deleteLabel={t("deleteText")} onRename={onRename} onDelete={onDelete} />
    </li>
  );
}
