import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "use-intl";
import { api } from "@/lib/api";
import { SITE_URL } from "@/shared/config";
import { sitePath } from "@/shared/locales";

let country: Promise<string | null> | undefined;

/** Asked for once. Where nobody can tell the country, nothing special is shown, as on the website. */
function loadCountry() {
  country ??= api.getRegion().then(
    (region) => region.country,
    () => {
      country = undefined;
      return null;
    },
  );
  return country;
}

export function useIsRussia() {
  const [isRussia, setIsRussia] = useState(false);
  useEffect(() => {
    let isShown = true;
    void loadCountry().then((code) => isShown && setIsRussia(code === "RU"));
    return () => {
      isShown = false;
    };
  }, []);
  return isRussia;
}

type Props = { checked?: boolean; onChange?: (isChecked: boolean) => void };

/** The law of Russia wants a separate agreement in every form that takes personal data. Elsewhere there is nothing. */
export function PersonalDataCheckbox({ checked, onChange }: Props) {
  const t = useTranslations("consent");
  const locale = useLocale();
  if (!useIsRussia()) return null;

  return (
    <label className="flex gap-3 text-start text-[15px]">
      <input
        type="checkbox"
        required
        checked={checked}
        onChange={onChange && ((event) => onChange(event.target.checked))}
        className="mt-1 size-4 shrink-0 accent-accent"
      />
      <span>
        {t.rich("personalData", {
          link: (text) => (
            <a
              href={SITE_URL + sitePath(locale, "/privacy")}
              target="_blank"
              rel="noreferrer"
              className="text-accent underline underline-offset-2"
            >
              {text}
            </a>
          ),
        })}
      </span>
    </label>
  );
}
