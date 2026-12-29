import { useTranslations } from "use-intl";
import type { KeyboardEvent } from "react";
import { Icon } from "@/components/icons";

export type VoiceTab = "ready" | "own";

export const VOICES_PANEL = "voices-panel";

const TABS = [
  { id: "own", icon: "microphone", label: "voiceCloning" },
  { id: "ready", icon: "text", label: "textToSpeech" },
] as const;

type Props = { value: VoiceTab; onChange: (tab: VoiceTab) => void };

/** The voices of the person are in one tab, ready voices in the other. */
export function VoiceTabs({ value, onChange }: Props) {
  const t = useTranslations("studio");

  function chooseWithKeyboard(event: KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? "own" : event.key === "End" || value === "own" ? "ready" : "own";
    onChange(next);
    event.currentTarget.querySelector<HTMLElement>(`[data-tab=${next}]`)?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label={t("voices")}
      onKeyDown={chooseWithKeyboard}
      className="grid w-full grid-cols-2 rounded-full border border-line bg-surface p-1 align-top sm:inline-grid sm:w-auto"
    >
      {TABS.map(({ id, icon, label }) => (
        <button
          key={id}
          type="button"
          role="tab"
          data-tab={id}
          aria-controls={VOICES_PANEL}
          aria-selected={value === id}
          tabIndex={value === id ? 0 : -1}
          onClick={() => onChange(id)}
          className="flex min-h-10 min-w-0 items-center justify-center gap-2 rounded-full px-2 text-sm leading-tight font-medium text-muted transition-colors hover:text-ink aria-selected:bg-accent aria-selected:text-on-accent min-[400px]:text-[15px] sm:px-5"
        >
          <Icon name={icon} className="size-4.5 max-[399px]:hidden" />
          <span className="min-w-0">{t(label)}</span>
        </button>
      ))}
    </div>
  );
}
