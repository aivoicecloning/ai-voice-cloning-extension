import { useTranslations } from "use-intl";
import { Icon } from "@/components/icons";
import { dangerButton, iconButton, primaryButton } from "@/components/styles";

type Props = {
  count: number;
  total: number;
  isBusy: boolean;
  onSelectAll: (isSelected: boolean) => void;
  onMerge: () => void;
  onDelete: () => void;
};

/** What can be done with the texts that are ticked in the list. */
export function SelectionToolbar({ count, total, isBusy, onSelectAll, onMerge, onDelete }: Props) {
  const t = useTranslations("projects");
  return (
    <div role="toolbar" aria-label={t("selected", { count })} className="shrink-0 rounded-xl bg-accent-soft p-2">
      <div className="flex h-8 items-center gap-3 ps-1 text-sm font-medium whitespace-nowrap">
        <input
          type="checkbox"
          checked={count === total}
          ref={(box) => {
            if (box) box.indeterminate = count < total;
          }}
          onChange={() => onSelectAll(count < total)}
          aria-label={t("selectAll")}
          title={t("selectAll")}
          className="size-4 accent-accent"
        />
        <span className="me-auto truncate">{t("selected", { count })}</span>
        <button
          type="button"
          onClick={() => onSelectAll(false)}
          aria-label={t("clearSelection")}
          title={t("clearSelection")}
          className={`${iconButton} size-8`}
        >
          <Icon name="close" className="size-4" />
        </button>
      </div>
      <div className="mt-1 flex gap-2">
        <button
          type="button"
          onClick={onMerge}
          disabled={isBusy || count < 2}
          className={`${primaryButton} min-h-10! min-w-0 flex-1 px-3!`}
        >
          {t("merge")}
        </button>
        <button
          type="button"
          onClick={onDelete}
          disabled={isBusy}
          aria-label={t("deleteTexts")}
          title={t("deleteTexts")}
          className={`${dangerButton} min-h-10!`}
        >
          <Icon name="trash" />
        </button>
      </div>
    </div>
  );
}
