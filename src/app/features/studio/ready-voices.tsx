import { useLocale, useTranslations } from "use-intl";
import { useState, type ReactNode } from "react";
import { Icon } from "@/components/icons";
import { ListSelect } from "@/components/list-select";
import { field } from "@/components/styles";
import { Voiceprint } from "@/components/voiceprint";
import type { Voice } from "@/lib/api";
import { useLanguageNames } from "@/lib/use-language-names";
import { SampleButton, type VoiceChoice } from "./sample-button";

type Props = { voices: Voice[] | undefined; failure: ReactNode; choice: VoiceChoice };

const SKELETON_ROWS = 5;
const row = "group relative flex h-18 shrink-0 items-center gap-3 rounded-xl border border-line px-3 transition-colors";

export function ReadyVoices({ voices, failure, choice }: Props) {
  const t = useTranslations("studio");
  const tProjects = useTranslations("projects");
  const locale = useLocale();
  const { nameOf, sort } = useLanguageNames();
  const [language, setLanguage] = useState("");
  const [typed, setTyped] = useState("");

  const languages = sort([...new Set(voices?.map((voice) => voice.language))]);
  const search = typed.trim().toLowerCase();
  // Voices in the language of the site come first.
  const rank = (voice: Voice) => (voice.language === locale ? 0 : 1);
  const shown = voices
    ?.filter((voice) => !language || voice.language === language)
    .filter((voice) => `${voice.name}\n${nameOf(voice.language)}`.toLowerCase().includes(search))
    .toSorted((a, b) => rank(a) - rank(b));

  return (
    // In a narrow window three rows, so that the text below is not far away.
    <div className="flex h-[21.5rem] flex-col gap-3 lg:h-full">
      <div className="flex min-h-10 items-center justify-between gap-2">
        <h2 className="text-lg leading-tight font-semibold">{t("selectVoice")}</h2>
        {/* The title may take two lines, the words of the filter are not cut. */}
        <div className="max-w-[65%] shrink-0">
          <ListSelect
            label={t("filter")}
            value={language}
            onChange={setLanguage}
            options={[{ value: "", name: t("allLanguages") }, ...languages.map((code) => ({ value: code, name: nameOf(code) }))]}
            className="h-10 w-full max-w-52 rounded-xl border border-line bg-surface ps-3 pe-2 text-[15px] transition-colors hover:border-accent"
          />
        </div>
      </div>

      <label className="relative block">
        <Icon name="search" className="absolute start-3 top-3 size-5 text-muted" />
        <input
          type="search"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          aria-label={`${tProjects("search")}: ${t("voices")}`}
          placeholder={tProjects("search")}
          className={`${field} ps-10`}
        />
      </label>

      <div className="-m-1 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-1 [scrollbar-width:thin]">
        {shown?.map((voice) => (
          <div
            key={voice.id}
            className={`${row} hover:border-accent has-checked:border-accent has-checked:bg-accent-soft has-focus-visible:outline-2 has-focus-visible:outline-accent`}
          >
            <span className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-accent-soft text-accent group-has-checked:bg-surface">
              <Voiceprint seed={voice.id} className="h-7 w-auto shrink-0" />
            </span>
            {/* The whole row chooses the voice, the button lies above it. */}
            <label className="min-w-0 flex-1 after:absolute after:inset-0">
              <input
                type="radio"
                name="voice"
                checked={voice.id === choice.selectedId}
                onChange={() => choice.onSelect(voice)}
                className="sr-only"
              />
              <span className="block truncate font-medium">{voice.name}</span>
              <span className="block truncate text-sm text-muted">{nameOf(voice.language)}</span>
            </label>
            <SampleButton voice={voice} choice={choice} />
          </div>
        ))}

        {!voices &&
          !failure &&
          Array.from({ length: SKELETON_ROWS }, (_, index) => <div key={index} className={`${row} animate-pulse bg-bg`} />)}
        {failure}
        {shown?.length === 0 && <p className="text-muted">{voices?.length ? tProjects("nothingFound") : t("noVoices")}</p>}
      </div>
    </div>
  );
}
