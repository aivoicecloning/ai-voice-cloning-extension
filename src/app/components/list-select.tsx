import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./icons";

export type SelectOption = { value: string; name: string };

type Props = {
  /** The purpose of the control: what it shows is the choice, so the name comes from here. */
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  /** What the button shows; without it, the name of the chosen option. */
  display?: string;
  className?: string;
};

const MIN_WIDTH = 176;
const MAX_HEIGHT = 240;

/** Letters typed in a quick sequence, so that a long list can be searched by them. */
function makeTypeahead() {
  let typed = "";
  let typedAt = 0;
  return (key: string) => {
    const now = Date.now();
    typed = now - typedAt < 600 ? typed + key : key;
    typedAt = now;
    // The same letter again and again walks through what starts with it.
    const probe = new Set(typed).size === 1 ? typed[0] : typed;
    return probe.toLowerCase();
  };
}

/**
 * A list that always opens downward. The popup of a real `select` chooses its side itself: it centers on
 * the chosen line, so a long list grows upward, and in the side panel it is often placed wrong entirely.
 */
export function ListSelect({ label, value, options, onChange, display, className = "" }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [typeahead] = useState(makeTypeahead);
  const chosen = options.find((option) => option.value === value);

  function open() {
    // Inside a dialog the list must lie in it: what is in the body stays under it.
    setHost((trigger.current?.closest("dialog") as HTMLElement | null) ?? document.body);
    setIsOpen(true);
  }

  function close(backToTrigger = false) {
    setIsOpen(false);
    if (backToTrigger) trigger.current?.focus();
  }

  function choose(option: SelectOption) {
    onChange(option.value);
    close(true);
  }

  function focusOption(index: number) {
    const item = list.current?.querySelectorAll<HTMLElement>('[role="option"]')[index];
    item?.focus();
  }

  const focusedIndex = () =>
    [...(list.current?.querySelectorAll('[role="option"]') ?? [])].indexOf(document.activeElement as Element);

  function onTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      open();
    } else if (event.key === "Escape" && isOpen) {
      event.preventDefault();
      event.stopPropagation();
      close(true);
    }
  }

  function onListKeyDown(event: KeyboardEvent<HTMLUListElement>) {
    const index = focusedIndex();
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        focusOption(Math.min(index + 1, options.length - 1));
        break;
      case "ArrowUp":
        event.preventDefault();
        focusOption(Math.max(index - 1, 0));
        break;
      case "Home":
        event.preventDefault();
        focusOption(0);
        break;
      case "End":
        event.preventDefault();
        focusOption(options.length - 1);
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        if (index >= 0) choose(options[index]);
        break;
      case "Escape":
        event.preventDefault();
        event.stopPropagation();
        close(true);
        break;
      case "Tab":
        close();
        break;
      default: {
        if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) break;
        const probe = typeahead(event.key);
        for (let step = 1; step <= options.length; step++) {
          const next = (index + step) % options.length;
          if (options[next].name.toLowerCase().startsWith(probe)) {
            focusOption(next);
            break;
          }
        }
      }
    }
  }

  useLayoutEffect(() => {
    if (!isOpen) return;
    const panel = list.current!;
    /** The list follows its button when what is behind it moves. */
    function place() {
      const box = trigger.current!.getBoundingClientRect();
      const width = Math.min(Math.max(box.width, MIN_WIDTH), window.innerWidth - 16);
      panel.style.width = `${width}px`;
      panel.style.left = `${Math.min(Math.max(8, box.left), window.innerWidth - width - 8)}px`;
      panel.style.top = `${box.bottom + 4}px`;
      panel.style.maxHeight = `${Math.max(96, Math.min(MAX_HEIGHT, window.innerHeight - box.bottom - 12))}px`;
    }
    place();
    const current =
      panel.querySelector<HTMLElement>('[aria-selected="true"]') ?? panel.querySelector<HTMLElement>('[role="option"]');
    if (current) {
      // Centers the choice in the list without scrolling what is behind it.
      const panelBox = panel.getBoundingClientRect();
      const itemBox = current.getBoundingClientRect();
      panel.scrollTop += itemBox.top - panelBox.top - (panel.clientHeight - itemBox.height) / 2;
      current.focus({ preventScroll: true });
    }

    function onClick({ target }: MouseEvent) {
      const inside =
        target instanceof Element && (trigger.current!.contains(target) || panel.contains(target));
      if (!inside) close();
    }
    document.addEventListener("click", onClick);
    document.addEventListener("scroll", place, { capture: true });
    window.addEventListener("resize", place);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("scroll", place, { capture: true });
      window.removeEventListener("resize", place);
    };
  }, [isOpen]);

  return (
    <>
      <button
        type="button"
        ref={trigger}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => (isOpen ? close() : open())}
        onKeyDown={onTriggerKeyDown}
        className={`flex items-center gap-2 text-start focus-visible:outline-2 focus-visible:outline-accent ${className}`}
      >
        <span className="min-w-0 flex-1 truncate">{display ?? chosen?.name ?? value}</span>
        <Icon name="chevron" className={`size-4 text-muted transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>
      {isOpen &&
        host &&
        createPortal(
          <ul
            role="listbox"
            aria-label={label}
            ref={list}
            onKeyDown={onListKeyDown}
            className="fixed z-50 overflow-y-auto rounded-xl border border-line bg-surface p-1.5 text-ink shadow-lg [scrollbar-width:thin]"
          >
            {options.map((option) => (
              <li
                key={option.value}
                role="option"
                data-value={option.value}
                aria-selected={option.value === value}
                tabIndex={-1}
                onClick={() => choose(option)}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-[15px] hover:bg-accent-soft focus-visible:bg-accent-soft aria-selected:font-medium aria-selected:text-accent"
              >
                <span className="min-w-0 flex-1 truncate">{option.name}</span>
                {option.value === value && <Icon name="save" className="size-4" />}
              </li>
            ))}
          </ul>,
          host,
        )}
    </>
  );
}
