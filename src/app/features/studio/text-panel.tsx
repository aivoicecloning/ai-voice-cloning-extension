import { useTranslations } from "use-intl";
import { useState } from "react";
import { CardMenu, CardMenuUpload } from "@/components/card-menu";
import { card, primaryButton } from "@/components/styles";
import { readTextFile } from "@/lib/read-text-file";

type Props = {
  text: string;
  maxLength: number;
  /** What the voice says instead of the text, which is in another language. */
  translation: string | undefined;
  onChange: (text: string) => void;
  /** Missing when there is nothing to save. */
  onSave: (() => void) | undefined;
};

export function TextPanel({ text, maxLength, translation, onChange, onSave }: Props) {
  const t = useTranslations("studio");
  const tProjects = useTranslations("projects");
  const [isUnreadable, setIsUnreadable] = useState(false);
  const isTooLong = text.length > maxLength;

  async function openFile(file: File) {
    const content = await readTextFile(file);
    setIsUnreadable(content === null);
    if (content !== null) onChange(content);
  }

  return (
    <section aria-labelledby="text-title" className={`${card} relative flex flex-col px-4 py-2.5 lg:p-5`}>
      {/* A line above the text, or on a wide screen only the dots at the edge of the card. */}
      <div className="mb-2 flex h-10 items-center justify-between lg:absolute lg:end-0 lg:top-6 lg:mb-0">
        <h2 id="text-title" className="text-lg font-semibold lg:sr-only">
          {t("text")}
        </h2>
        <CardMenu>
          <CardMenuUpload label={t("openFile")} accept=".txt,.md,text/plain" onChoose={openFile} />
        </CardMenu>
      </div>
      <div className="flex flex-1 flex-col overflow-hidden rounded-xl border border-muted/50 bg-bg transition-colors hover:border-accent has-focus:border-accent lg:rounded-2xl lg:border-line lg:bg-transparent">
        <textarea
          dir={text ? "auto" : undefined}
          aria-labelledby="text-title"
          aria-describedby="text-counter"
          value={text}
          onChange={(event) => onChange(event.target.value)}
          placeholder={t("textPlaceholder")}
          className={`min-h-68 flex-1 resize-none bg-transparent px-3.5 py-3 text-lg leading-relaxed outline-none placeholder:text-muted lg:p-4 ${translation ? "lg:min-h-44" : ""}`}
        />
        {/* In a narrow window it would push the settings away. There it is only in the list of recordings. */}
        {translation && (
          <section
            aria-label={t("translation")}
            tabIndex={0}
            className="max-h-48 overflow-y-auto border-t border-line px-4 py-3 text-muted -outline-offset-2 max-lg:hidden"
          >
            <p className="text-sm">{t("translation")}</p>
            <p dir="auto" className="mt-1 whitespace-pre-line">
              {translation}
            </p>
          </section>
        )}
      </div>
      {/* As tall as the button and as two lines of the counter, so that nothing moves when the button appears. */}
      <div className="mt-1 flex min-h-9 items-center justify-end gap-3 lg:mt-2 lg:gap-4">
        <p
          id="text-counter"
          className={`text-end text-sm leading-tight tabular-nums ${isTooLong ? "text-record" : "text-muted"}`}
        >
          {isUnreadable ? t("fileUnreadable") : t("counter", { count: text.length, max: maxLength })}
        </p>
        {onSave && (
          <button
            type="button"
            onClick={onSave}
            disabled={isTooLong}
            className={`${primaryButton} min-h-8! shrink-0 rounded-full! px-4! text-sm`}
          >
            {tProjects("save")}
          </button>
        )}
      </div>
    </section>
  );
}
