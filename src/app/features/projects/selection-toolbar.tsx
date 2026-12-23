import { useTranslations } from "use-intl";
import { Icon } from "@/components/icons";
import { secondaryButton } from "@/components/styles";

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
  const isAll = count === total;
  return (
    <div
      role="toolbar"
      aria-label={t("selected", { count })}
      className="flex items-center gap-x-2 gap-y-1 rounded-xl bg-accent-soft p-1.5 lg:flex-wrap"
    >
      {/* In one column with the ticks of the texts. One line at any narrow width, so that nothing below it moves. */}
      <label className="flex min-h-10 min-w-0 flex-1 items-center gap-3 ps-2.5 text-[15px] font-medium lg:basis-full">
        <input
          type="checkbox"
          checked={isAll}
          ref={(box) => {
            if (box) box.indeterminate = !isAll;
          }}
          onChange={() => onSelectAll(!isAll)}
          className="size-4 shrink-0 accent-accent"
        />
        <span className="truncate">{t("selectAll")}</span>
      </label>
      <div className="flex shrink-0 gap-1.5 lg:flex-auto">
        <button
          type="button"
          onClick={onMerge}
          disabled={isBusy || count < 2}
          className={`${secondaryButton} min-h-10! flex-auto px-3! text-[15px]`}
        >
          {t("merge")}
        </button>
        <button
          type="button"
          onClick={onDelete}
          disabled={isBusy}
          aria-label={t("deleteTexts")}
          title={t("deleteTexts")}
          className={`${secondaryButton} min-h-10! px-2.5!`}
        >
          <Icon name="trash" />
        </button>
      </div>
    </div>
  );
}
