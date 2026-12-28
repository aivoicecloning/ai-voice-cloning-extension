import { useTranslations } from "use-intl";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { NameField } from "@/components/name-field";
import { RowActions } from "@/components/row-actions";
import { iconButton } from "@/components/styles";
import { NAME_LENGTH, type Project } from "@/lib/api";

type Props = {
  project: Project;
  isCurrent: boolean;
  isExpanded: boolean;
  onOpen: () => void;
  onExpand: () => void;
  onRename: (name: string) => Promise<unknown>;
  onDelete: () => void;
};

/** A project in the list, above its texts. */
export function ProjectRow({ project, isCurrent, isExpanded, onOpen, onExpand, onRename, onDelete }: Props) {
  const t = useTranslations("projects");
  const [isRenaming, setIsRenaming] = useState(false);

  return (
    <div
      className={`group/row flex min-h-11 items-center rounded-xl pe-1 transition-colors hover:bg-accent-soft ${isCurrent ? "bg-accent-soft font-medium" : ""}`}
    >
      {isRenaming ? (
        <NameField
          name={project.name}
          maxLength={NAME_LENGTH}
          onSave={onRename}
          onClose={() => setIsRenaming(false)}
          className="ps-3"
        />
      ) : (
        <button
          type="button"
          onClick={onOpen}
          aria-current={isCurrent || undefined}
          className="min-h-11 min-w-0 flex-1 truncate ps-3 text-start"
        >
          {project.name}
        </button>
      )}
      {!project.isDefault && (
        <RowActions
          name={project.name}
          isRenaming={isRenaming}
          onRename={() => setIsRenaming(true)}
          deletion={{ label: t("delete"), onDelete }}
        />
      )}
      <button
        type="button"
        onClick={onExpand}
        aria-expanded={isExpanded}
        aria-label={t("showTexts", { name: project.name })}
        title={t("showTexts", { name: project.name })}
        className={`${iconButton} size-9!`}
      >
        <Icon name="triangle" className={`size-4 transition-transform ${isExpanded ? "" : "rotate-180"}`} />
      </button>
    </div>
  );
}
