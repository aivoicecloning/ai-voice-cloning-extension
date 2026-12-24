import { expect, it } from "vitest";
import { endingOf, fileNameOf } from "./recording-name";

it("calls a recording after its text, language and number", () => {
  const recording = { title: "Chapter one", language: "en", number: 2 };
  expect(endingOf(recording)).toBe("-en-2");
  expect(fileNameOf(recording)).toBe("Chapter one-en-2.mp3");
  expect(fileNameOf({ ...recording, title: "What?\nWho: me/you " })).toBe("What Who me you-en-2.mp3");
});
