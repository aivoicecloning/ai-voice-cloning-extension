import { useState } from "react";
import { useTranslations } from "use-intl";
import { Icon } from "@/components/icons";
import { NameField } from "@/components/name-field";
import { RowActions } from "@/components/row-actions";
import { Spinner } from "@/components/spinner";
import { iconButton } from "@/components/styles";
import { api, RECORDING_NAME_LENGTH, type Recording } from "@/lib/api";
import { download } from "@/lib/files";
import { useErrorText } from "@/lib/use-error-text";
import { useLanguageNames } from "@/lib/use-language-names";
import { Player } from "./player";
import { fileNameOf, partsOf } from "./recording-name";

type Props = {
  recording: Recording;
  onRename: (id: string, name: string) => Promise<unknown>;
  onDelete: (id: string) => void;
};

export function RecordingItem({ recording, onRename, onDelete }: Props) {
  const t = useTranslations("studio");
  const errorText = useErrorText();
  const { nameOf } = useLanguageNames();
  const [isRenaming, setIsRenaming] = useState(false);
  const { id, status } = recording;
  const { start, end } = partsOf(recording);
  const isFinished = status === "completed" || status === "failed";

  return (
    <li className="group/row grid grid-cols-1 gap-3 py-5 sm:grid-cols-[1fr_20rem] sm:gap-8">
      <div className="min-w-0">
        <p className="text-sm wrap-anywhere text-muted">
          {recording.voiceName} · {nameOf(recording.language)}
        </p>
        <div className="mt-1 flex">
          {isRenaming ? (
            <NameField
              name={start + end}
              maxLength={RECORDING_NAME_LENGTH}
              onSave={(name) => onRename(id, name)}
              onClose={() => setIsRenaming(false)}
            />
          ) : (
            // A long title is cut, and the end of the name stays.
            <p dir="ltr" className="flex min-w-0">
              <bdi className="truncate">{start}</bdi>
              <span className="shrink-0">{end}</span>
            </p>
          )}
          {isFinished && (
            <RowActions name={start + end} isRenaming={isRenaming} onRename={() => setIsRenaming(true)} />
          )}
        </div>
        {recording.translatedText && (
          <p className="mt-1 line-clamp-2 text-muted">
            <span className="sr-only">{t("translation")}: </span>
            {recording.translatedText}
          </p>
        )}
        {recording.usedFallback && <p className="mt-1 text-sm text-muted">{t("fallback")}</p>}
      </div>

      <div className="flex items-center gap-1">
        {status === "completed" ? (
          <Player path={api.audioPath(id)} />
        ) : (
          <div role="status" className="flex flex-1 items-center gap-3">
            {!isFinished && (
              // In the place of the button that will play the recording.
              <span className="flex size-11 items-center justify-center rounded-full bg-accent-soft text-accent">
                <Spinner />
              </span>
            )}
            <div>
              <p className={`font-medium ${status === "failed" ? "text-record" : "text-accent"}`}>
                {t(status === "running" ? "generating" : `status.${status}`)}
              </p>
              {recording.errorCode && <p className="text-sm text-muted">{errorText(recording.errorCode)}</p>}
            </div>
          </div>
        )}
        {status === "completed" && (
          <button
              type="button"
              onClick={() => void download(api.audioPath(id), fileNameOf(recording)).catch(console.error)}
              aria-label={t("download")}
              title={t("download")}
              className={iconButton}
            >
              <Icon name="download" />
            </button>
        )}
        {isFinished && (
          <button type="button" onClick={() => onDelete(id)} aria-label={t("delete")} className={iconButton}>
            <Icon name="trash" />
          </button>
        )}
      </div>
    </li>
  );
}
