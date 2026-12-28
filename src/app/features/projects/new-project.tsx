import { useTranslations } from "use-intl";
import { useState, type ReactNode } from "react";
import { NameField } from "@/components/name-field";
import { NAME_LENGTH } from "@/lib/api";

type Props = { onCreate: (name: string) => Promise<unknown>; className: string; children: ReactNode };

/** A button that gives its place to a field for the name of the new project. */
export function NewProject({ onCreate, className, children }: Props) {
  const t = useTranslations("projects");
  const [isNaming, setIsNaming] = useState(false);

  return (
    <div className="grid items-center *:[grid-area:1/1]">
      {/* Behind the field the button is only invisible, because the focus comes back to it. */}
      <button
        type="button"
        onClick={() => setIsNaming(true)}
        className={`${className} ${isNaming ? "pointer-events-none opacity-0" : ""}`}
      >
        {children}
      </button>
      {isNaming && (
        <NameField
          name=""
          placeholder={t("name")}
          maxLength={NAME_LENGTH}
          onSave={onCreate}
          onClose={() => setIsNaming(false)}
          className="ps-3 pe-1"
        />
      )}
    </div>
  );
}
