import type { Recording } from "@/lib/api";

type Named = Pick<Recording, "title" | "language" | "number">;

/** The end of the name, which tells the recordings of one text apart. */
export const endingOf = ({ language, number }: Named) => `-${language}-${number}`;

/** For example "Chapter one-en-2.mp3". */
export const fileNameOf = (recording: Named) =>
  `${recording.title.replace(/[\s\\/:*?"<>|]+/g, " ").trim()}${endingOf(recording)}.mp3`;
