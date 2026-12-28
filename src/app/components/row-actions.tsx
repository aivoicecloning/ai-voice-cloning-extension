import { useTranslations } from "use-intl";
import { Icon } from "./icons";
import { iconButton } from "./styles";

type Props = {
  name: string;
  /** While the name is being changed, it has the whole row. */
  isRenaming: boolean;
  onRename: () => void;
  deletion?: { label: string; onDelete: () => void };
};

/**
 * Renaming and deleting, at the end of a row with the class `group/row`. They appear when the mouse is over the row or
 * the keyboard has come to it. Where there is no mouse, they are always there.
 * Until then they only have no width: elements that are not displayed cannot get the focus.
 */
export function RowActions({ name, isRenaming, onRename, deletion }: Props) {
  const t = useTranslations("projects");
  const actions = [
    { icon: "edit" as const, label: t("rename"), onClick: onRename },
    ...(deletion ? [{ icon: "trash" as const, label: deletion.label, onClick: deletion.onDelete }] : []),
  ];

  return (
    <div
      className={`-my-1 flex w-0 shrink-0 overflow-hidden ${isRenaming ? "" : "group-hover/row:w-auto group-has-focus-visible/row:w-auto [@media(hover:none)]:w-auto"}`}
    >
      {actions.map(({ icon, label, onClick }) => (
        <button
          key={icon}
          type="button"
          onClick={onClick}
          aria-label={`${label}: ${name}`}
          title={label}
          className={`${iconButton} size-8!`}
        >
          <Icon name={icon} className="size-4" />
        </button>
      ))}
    </div>
  );
}
