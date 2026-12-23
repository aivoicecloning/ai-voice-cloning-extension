import { useTranslations } from "use-intl";
import { useState, type ChangeEvent } from "react";
import { Dropdown } from "@/components/dropdown";
import { Icon } from "@/components/icons";
import { card, iconButton } from "@/components/styles";
import { readTextFile } from "@/lib/read-text-file";

type Props = {
  text: string;
  maxLength: number;
  onChange: (text: string) => void;
  /** Missing when there is nothing to save. */
  onSave: (() => void) | undefined;
};

const menuItem =
  "flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-[15px] transition-colors hover:bg-accent-soft focus-within:outline-2 focus-within:outline-accent";

export function TextPanel({ text, maxLength, onChange, onSave }: Props) {
  const t = useTranslations("studio");
  const tNav = useTranslations("nav");
  const tProjects = useTranslations("projects");
  const [isUnreadable, setIsUnreadable] = useState(false);

  async function openFile({ target }: ChangeEvent<HTMLInputElement>) {
    const file = target.files?.[0];
    if (!file) return;
    const content = await readTextFile(file);
    setIsUnreadable(content === null);
    if (content !== null) onChange(content);
    target.value = "";
  }

  return (
    <section aria-labelledby="text-title" className={`${card} relative flex flex-col px-4 py-2.5 lg:p-5`}>
      {/* A line above the text, or on a wide screen only the dots at the edge of the card. */}
      <div className="mb-2 flex h-10 items-center justify-between lg:absolute lg:end-0 lg:top-6 lg:mb-0">
        <h2 id="text-title" className="text-lg font-semibold lg:sr-only">
          {t("text")}
        </h2>
        <Dropdown
          label={tNav("menu")}
          triggerClassName={`${iconButton} lg:w-5 lg:hover:bg-transparent`}
          panelClassName="end-0 z-10 w-max max-w-[calc(100vw-4rem)] p-1.5 lg:end-2"
          trigger={<Icon name="more" className="size-6 shrink-0 stroke-[3.5] lg:rotate-90" />}
        >
          <label data-closes className={menuItem}>
            <Icon name="upload" className="size-4" />
            {t("openFile")}
            <input type="file" accept=".txt,.md,text/plain" onChange={openFile} className="sr-only" />
          </label>
          {onSave && (
            <button type="button" data-closes onClick={onSave} className={menuItem}>
              <Icon name="save" className="size-4" />
              {tProjects("save")}
            </button>
          )}
        </Dropdown>
      </div>
      <textarea
        dir={text ? "auto" : undefined}
        aria-labelledby="text-title"
        aria-describedby="text-counter"
        value={text}
        onChange={(event) => onChange(event.target.value)}
        placeholder={t("textPlaceholder")}
        className="min-h-68 flex-1 resize-none rounded-xl border border-muted/50 bg-bg px-3.5 py-3 text-lg leading-relaxed outline-none transition-colors placeholder:text-muted hover:border-accent focus:border-accent lg:rounded-2xl lg:border-line lg:bg-transparent lg:p-4"
      />
      <p
        id="text-counter"
        className={`mt-1 text-end text-sm tabular-nums lg:mt-3 ${text.length > maxLength ? "text-record" : "text-muted"}`}
      >
        {isUnreadable ? t("fileUnreadable") : t("counter", { count: text.length, max: maxLength })}
      </p>
    </section>
  );
}
