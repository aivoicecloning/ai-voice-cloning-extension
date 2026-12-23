import { useTranslations } from "use-intl";
import { Icon } from "@/components/icons";
import { iconButton } from "@/components/styles";

type Props = { name: string; deleteLabel: string; onRename: () => void; onDelete: () => void };

/**
 * Renaming and deleting, at the end of a row with the class `group/row`. They appear when the mouse is over the row or
 * the keyboard has come to it. Where there is no mouse, they are always there.
 */
export function RowActions({ name, deleteLabel, onRename, onDelete }: Props) {
  const t = useTranslations("projects");
  const actions = [
    { icon: "edit", label: t("rename"), onClick: onRename },
    { icon: "trash", label: deleteLabel, onClick: onDelete },
  ] as const;

  return (
    <div className="hidden shrink-0 group-hover/row:flex group-has-focus-visible/row:flex [@media(hover:none)]:flex">
      {actions.map(({ icon, label, onClick }) => (
        <button
          key={icon}
          type="button"
          onClick={onClick}
          aria-label={`${label}: ${name}`}
          title={label}
          className={`${iconButton} size-8`}
        >
          <Icon name={icon} className="size-4" />
        </button>
      ))}
    </div>
  );
}
