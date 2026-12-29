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
  const { newVoice, pricing } = messages as Record<string, Record<string, string>>;
  // Each names its documents, and the names are links.
  for (const tag of ["terms", "use", "privacy"]) expect(newVoice.consent).toMatch(new RegExp(`<${tag}>.+</${tag}>`));
  for (const tag of ["terms", "refund"]) expect(pricing.agreement).toMatch(new RegExp(`<${tag}>.+</${tag}>`));
  expect(extension.saved).toContain("{project}");
  expect(projects.deleteConfirm).toContain("{name}");
  for (const name of ["voiceSelected", "selected", "deleteTextsConfirm"]) expect(projects[name]).toContain("{count}");
  for (const name of ["showTexts", "deleteTextConfirm"]) expect(projects[name]).toContain("{name}");
});

const LISTINGS = readdirSync("public/_locales");

test("the store has a listing in all of its languages", () => {
  expect(LISTINGS).toHaveLength(55);
});

test.each(LISTINGS)("the listing %s fits the store", (locale) => {
  const { appName, shortDesc, storeDesc } = JSON.parse(readFileSync(`public/_locales/${locale}/messages.json`, "utf8"));
  expect(appName.message.length).toBeLessThanOrEqual(75);
  expect(shortDesc.message.length).toBeLessThanOrEqual(132);
  // People search by the name. With fewer repeats they do not find it, with more the store takes it for spam.
  const repeats = storeDesc.message.toLowerCase().split(appName.message.toLowerCase()).length - 1;
  expect(repeats).toBeGreaterThanOrEqual(12);
  expect(repeats).toBeLessThanOrEqual(14);
});

test("languages of Chrome are recognised", () => {
  expect(["ru", "pt-BR", "zh-TW", "fil", "nb", "xx"].map(toLocale)).toEqual(["ru", "pt", "zh", "tl", "no", "en"]);
});
