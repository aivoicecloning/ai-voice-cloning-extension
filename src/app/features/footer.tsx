import { useTranslations } from "use-intl";
import { Dropdown } from "@/components/dropdown";
import { Icon } from "@/components/icons";
import { CONTACT_EMAIL } from "@/shared/config";

const STARS = [1, 2, 3, 4, 5];
/** The store knows the extension by the same identifier as the browser. */
const REVIEWS_URL = `https://chromewebstore.google.com/detail/${chrome.runtime.id}/reviews`;

export function Footer() {
  const t = useTranslations("extension");
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex min-h-11 max-w-6xl flex-wrap items-center justify-between gap-x-4 px-3 text-[15px] lg:px-6">
        {CONTACT_EMAIL && (
          // The address is shown, because not everyone has a mail program that opens from a link.
          <Dropdown
            label={t("contacts")}
            trigger={t("contacts")}
            triggerClassName="block py-2 transition-colors hover:text-accent"
            panelClassName="start-0 bottom-full z-10 px-4 py-3"
          >
            <a href={`mailto:${CONTACT_EMAIL}`} className="whitespace-nowrap text-accent select-all hover:underline">
              {CONTACT_EMAIL}
            </a>
          </Dropdown>
        )}
        <a href={REVIEWS_URL} target="_blank" className="flex items-center gap-2 py-2">
          {t("rateUs")}
          <span className="flex">
            {STARS.map((star) => (
              // The star under the pointer is filled together with the ones before it.
              <Icon
                key={star}
                name="star"
                className="size-6 px-0.5 transition-colors hover:fill-accent hover:text-accent [&:has(~:hover)]:fill-accent [&:has(~:hover)]:text-accent"
              />
            ))}
          </span>
        </a>
      </div>
    </footer>
  );
}
