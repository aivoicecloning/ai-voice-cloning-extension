import { useTranslations } from "use-intl";
import { secondaryButton } from "@/components/styles";
import type { Recording } from "@/lib/api";
import { RecordingItem } from "./recording-item";

type Props = {
  recordings: Recording[];
  emptyText: string;
  /** Missing when all of them are shown. */
  onShowMore: (() => void) | undefined;
  onRename: (id: string, name: string) => Promise<unknown>;
  onDelete: (id: string) => void;
};

export function RecordingList({ recordings, emptyText, onShowMore, onRename, onDelete }: Props) {
  const t = useTranslations("studio");
  if (recordings.length === 0) return <p className="mt-3 px-1 text-muted">{emptyText}</p>;

  return (
    <>
      <ul className="mt-2 divide-y divide-line border-b border-line">
        {recordings.map((recording) => (
          <RecordingItem key={recording.id} recording={recording} onRename={onRename} onDelete={onDelete} />
        ))}
      </ul>
      {onShowMore && (
        <button type="button" onClick={onShowMore} className={`${secondaryButton} mt-4`}>
          {t("more")}
        </button>
      )}
    </>
  );
}
