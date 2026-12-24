import type { ComponentProps, ReactNode } from "react";
import { useTranslations } from "use-intl";
import { Dropdown } from "./dropdown";
import { Icon } from "./icons";

type IconName = ComponentProps<typeof Icon>["name"];

const item =
  "flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-start text-[15px] transition-colors hover:bg-accent-soft focus-within:outline-2 focus-within:outline-accent";

/** Three dots with the actions of a card. */
export function CardMenu({ children }: { children: ReactNode }) {
  const t = useTranslations("nav");
  return (
    <Dropdown
      label={t("menu")}
      triggerClassName="flex h-10 w-5 items-center justify-center text-muted transition-colors hover:text-ink"
      panelClassName="end-0 z-10 w-max max-w-[calc(100vw-4rem)] p-1.5 lg:end-2"
      trigger={<Icon name="more" className="size-6 shrink-0 stroke-[3.5]" />}
    >
      {children}
    </Dropdown>
  );
}

type ActionProps = { icon: IconName; label: string; onClick: () => void };

export function CardMenuAction({ icon, label, onClick }: ActionProps) {
  return (
    <button type="button" data-closes onClick={onClick} className={item}>
      <Icon name={icon} className="size-4 shrink-0" />
      {label}
    </button>
  );
}

type UploadProps = { label: string; accept: string; onChoose: (file: File) => void };

/** Opens the list of files at once. */
export function CardMenuUpload({ label, accept, onChoose }: UploadProps) {
  return (
    <label data-closes className={item}>
      <Icon name="upload" className="size-4 shrink-0" />
      {label}
      <input
        type="file"
        accept={accept}
        onChange={({ target }) => {
          const file = target.files?.[0];
          // The same file can be chosen again after it has been changed.
          target.value = "";
          if (file) onChoose(file);
        }}
        className="sr-only"
      />
    </label>
  );
}
