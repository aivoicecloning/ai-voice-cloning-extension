import type { ReactNode } from "react";
import { useLocale } from "use-intl";
import { SITE_URL } from "@/shared/config";
import { sitePath, type Locale } from "@/shared/locales";

type Props = {
  name: string;
  /** What the browser says when the box is not ticked, in the language of the extension. */
  error: string;
  children: ReactNode;
};

/** The person has to tick it: it is never ticked in advance. */
export function ConsentCheckbox({ name, error, children }: Props) {
  return (
    <label className="flex gap-3 text-start text-[15px]">
      <input
        name={name}
        type="checkbox"
        required
        onInvalid={({ currentTarget }) => currentTarget.setCustomValidity(error)}
        onChange={({ currentTarget }) => currentTarget.setCustomValidity("")}
        className="mt-1 size-4 shrink-0 accent-accent"
      />
      <span>{children}</span>
    </label>
  );
}

/** The documents that the texts of the checkboxes name. They are on the website. */
export function useDocumentLinks() {
  const locale = useLocale() as Locale;
  const to = (path: string) =>
    function DocumentLink(text: ReactNode) {
      return (
        <a
          href={SITE_URL + sitePath(locale, path)}
          target="_blank"
          rel="noreferrer"
          className="text-accent underline underline-offset-2"
        >
          {text}
        </a>
      );
    };
  return { terms: to("/terms"), use: to("/acceptable-use"), refund: to("/refund"), privacy: to("/privacy") };
}
