import type { SavedText } from "@/lib/api";

/** Enough to recognise a text: a screen reader should not read all of it. */
const TITLE_LENGTH = 80;

/** What a text is called in lists. */
export const titleOf = ({ name, text }: SavedText) => name ?? text.slice(0, TITLE_LENGTH);
