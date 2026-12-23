import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { LOCALES, toLocale } from "./locales";

type Tree = { [key: string]: string | Tree };

const read = (locale: string): Tree => JSON.parse(readFileSync(`messages/${locale}.json`, "utf8"));

/** Names of all texts, for example "extension.saved". */
const names = (tree: Tree, path = ""): string[] =>
  Object.entries(tree).flatMap(([key, value]) =>
    typeof value === "string" ? [path + key] : names(value, `${path}${key}.`),
  );

test("there is a file for every language", () => {
  expect(readdirSync("messages").sort()).toEqual(LOCALES.map((locale) => `${locale}.json`).sort());
});

test.each(LOCALES)("%s has all texts", (locale) => {
  const messages = read(locale);
  expect(names(messages)).toEqual(names(read("en")));
  const { extension, projects } = messages as { extension: Record<string, string>; projects: Record<string, string> };
  expect(extension.saved).toContain("{project}");
  expect(projects.deleteConfirm).toContain("{name}");
  for (const name of ["voiceSelected", "selected", "deleteTextsConfirm"]) expect(projects[name]).toContain("{count}");
  for (const name of ["showTexts", "deleteTextConfirm"]) expect(projects[name]).toContain("{name}");
  expect(extension.description.length).toBeLessThanOrEqual(132);
});

test("languages of Chrome are recognised", () => {
  expect(["ru", "pt-BR", "zh-TW", "fil", "nb", "xx"].map(toLocale)).toEqual(["ru", "pt", "zh", "tl", "no", "en"]);
});
