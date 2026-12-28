import { expect, it } from "vitest";
import { fileNameOf, partsOf } from "./recording-name";

const recording = { name: null, title: "Chapter one", language: "en", number: 2 };

it("calls a recording after its text, language and number", () => {
  expect(partsOf(recording)).toEqual({ start: "Chapter one", end: "-en-2" });
  expect(fileNameOf(recording)).toBe("Chapter one-en-2.mp3");
  expect(fileNameOf({ ...recording, title: "What?\nWho: me/you " })).toBe("What Who me you-en-2.mp3");
});

it("calls a recording as the person has named it", () => {
  const named = { ...recording, name: "Intro: take 3" };
  expect(partsOf(named)).toEqual({ start: "Intro: take 3", end: "" });
  expect(fileNameOf(named)).toBe("Intro take 3.mp3");
});
