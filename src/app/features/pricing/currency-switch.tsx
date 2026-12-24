import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { useTranslations } from "use-intl";
import { Dropdown } from "@/components/dropdown";
import { Icon } from "@/components/icons";
import type { Currency } from "./plans";

type Props = {
  currencies: Currency[];
  value: Currency;
  onChange: (currency: Currency) => void;
};

/** Windows has no flags among its characters, so they are drawn. */
const FLAGS: Record<Currency, ReactNode> = {
  USD: (
    <>
      <path fill="#fff" d="M0 0h21v14H0z" />
      <path stroke="#b22234" strokeWidth="1.08" d="M0 .54h21M0 2.7h21M0 4.85h21M0 7h21M0 9.15h21M0 11.3h21M0 13.46h21" />
      <path fill="#3c3b6e" d="M0 0h9.5v7.54H0z" />
      <path stroke="#fff" strokeWidth=".9" strokeLinecap="round" strokeDasharray="0 1.9" d="M1 1.4h8M1 3.8h8M1 6.2h8" />
    </>
  ),
  EUR: (
    <>
      <path fill="#039" d="M0 0h21v14H0z" />
      <circle cx="10.5" cy="7" r="4.4" fill="none" stroke="#fc0" strokeWidth="1.3" strokeLinecap="round" strokeDasharray="0 2.304" />
    </>
  ),
  RUB: (
    <>
      <path fill="#fff" d="M0 0h21v5H0z" />
      <path fill="#0039a6" d="M0 4.67h21v5H0z" />
      <path fill="#d52b1e" d="M0 9.33h21V14H0z" />
    </>
  ),
};

const Flag = ({ of }: { of: Currency }) => (
  <svg aria-hidden viewBox="0 0 21 14" className="h-3.5 w-[21px] shrink-0 rounded-[3px] outline-1 outline-line">
    {FLAGS[of]}
  </svg>
);

/** A list of real radio buttons, so that the choice is a part of the form. */
export function CurrencySwitch({ currencies, value, onChange }: Props) {
  const t = useTranslations("pricing");
  const ref = useRef<HTMLDivElement>(null);

  /** Enter would send the form, and Escape would close the window the prices are in. */
  function onKeyDown(event: KeyboardEvent) {
    const list = ref.current!.querySelector("details")!;
    const isChosen = event.key === "Enter" && event.target instanceof HTMLInputElement;
    if (!list.open || !(isChosen || event.key === "Escape")) return;
    event.preventDefault();
    list.open = false;
    list.querySelector("summary")!.focus();
  }

  return (
    <div ref={ref} onKeyDown={onKeyDown}>
      <Dropdown
        label={`${t("currency")}: ${value}`}
        trigger={
          <>
            <Flag of={value} />
            {value}
            <Icon name="chevron" className="size-3.5 text-muted" />
          </>
        }
        triggerClassName="flex min-h-12 cursor-pointer items-center gap-2 rounded-full border border-line px-4 font-medium transition-colors hover:border-accent max-sm:text-sm"
        panelClassName="end-0 z-10 w-36 p-1.5"
      >
        <div role="radiogroup" aria-label={t("currency")}>
          {currencies.map((one) => (
            <label key={one} className="block cursor-pointer">
              <input
                type="radio"
                name="currency"
                value={one}
                checked={one === value}
                onChange={() => onChange(one)}
                className="peer sr-only"
              />
              {/* A click closes the list, the arrow keys do not. */}
              <span
                data-closes
                className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 font-medium transition-colors hover:bg-accent-soft peer-checked:bg-accent-soft peer-focus-visible:outline-2 peer-focus-visible:outline-accent"
              >
                <Flag of={one} />
                {one}
              </span>
            </label>
          ))}
        </div>
      </Dropdown>
    </div>
  );
}
