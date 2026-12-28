import type { Recording } from "@/lib/api";

type Named = Pick<Recording, "name" | "title" | "language" | "number">;

/** A recording is called after its text until the person names it. The end tells the recordings of one text apart. */
export const partsOf = ({ name, title, language, number }: Named) =>
  name ? { start: name, end: "" } : { start: title, end: `-${language}-${number}` };

/** For example "Chapter one-en-2.mp3". */
export function fileNameOf(recording: Named) {
  const { start, end } = partsOf(recording);
  return `${start.replace(/[\s\\/:*?"<>|]+/g, " ").trim()}${end}.mp3`;
}
