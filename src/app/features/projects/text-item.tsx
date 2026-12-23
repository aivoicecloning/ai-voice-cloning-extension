import { useTranslations } from "use-intl";
import { isActive } from "@/features/studio/use-recordings";
import type { SavedText } from "@/lib/api";
import { useLanguageNames } from "@/lib/use-language-names";

/** Enough to recognise a text: a screen reader should not read all of it. */
const TITLE_LENGTH = 80;

type Props = {
  text: SavedText;
  isOpened: boolean;
  isSelected: boolean;
  onToggle: () => void;
  onOpen: (recordingId?: string) => void;
};

/** A text in the list of a project, with its recordings below. */
export function TextItem({ text: { text, recordings }, isOpened, isSelected, onToggle, onOpen }: Props) {
  const t = useTranslations("studio");
  const { nameOf } = useLanguageNames();
  const title = text.slice(0, TITLE_LENGTH);

  return (
    <li>
      <div className="flex items-center rounded-lg transition-colors hover:bg-accent-soft has-aria-current:bg-accent-soft">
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
          onClick={() => onOpen()}
          aria-current={isOpened || undefined}
          title={title}
          className="min-h-10 min-w-0 flex-1 truncate pe-2 text-start text-[15px] aria-current:font-medium"
        >
          <bdi>{title}</bdi>
        </button>
      </div>
      {recordings.length > 0 && (
        <ol className="ms-10 mb-1">
          {recordings.map((recording, index) => (
            <li key={recording.id}>
              <button
                type="button"
                onClick={() => onOpen(recording.id)}
                className="flex min-h-8 w-full items-center gap-2 rounded-lg px-2 text-start text-sm text-muted transition-colors hover:bg-accent-soft hover:text-ink"
              >
                <span className="min-w-0 truncate">
                  {index + 1}. {recording.voiceName} · {nameOf(recording.language)}
                </span>
                {recording.status !== "completed" && (
                  <span
                    title={t(`status.${recording.status}`)}
                    className={`ms-auto size-2 shrink-0 rounded-full ${isActive(recording) ? "animate-pulse bg-accent" : "bg-record"}`}
                  >
                    <span className="sr-only">{t(`status.${recording.status}`)}</span>
                  </span>
                )}
              </button>
            </li>
          ))}
        </ol>
      )}
    </li>
  );
}
