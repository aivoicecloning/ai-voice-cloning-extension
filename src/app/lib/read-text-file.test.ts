import { expect, test } from "vitest";
import { readTextFile } from "./read-text-file";

test("reads UTF-8 without the byte order mark", async () => {
  expect(await readTextFile(new Blob(["\uFEFFПривет, мир\n"]))).toBe("Привет, мир");
});

test("reads windows-1251", async () => {
  expect(await readTextFile(new Blob([new Uint8Array([0xcf, 0xf0, 0xe8, 0xe2, 0xe5, 0xf2])]))).toBe("Привет");
});

test("rejects binary and large files", async () => {
  expect(await readTextFile(new Blob([new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x00])]))).toBeNull();
  expect(await readTextFile(new Blob(["a".repeat(1024 * 1024 + 1)]))).toBeNull();
});
