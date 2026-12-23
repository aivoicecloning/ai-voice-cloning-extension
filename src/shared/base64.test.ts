import { expect, test } from "vitest";
import { fromBase64, toBase64 } from "./base64";

test("a large file survives the way through a message", async () => {
  const bytes = Uint8Array.from({ length: 100_000 }, (_, index) => index % 256);
  const restored = fromBase64(await toBase64(new Blob([bytes])), "audio/wav");
  expect(restored.type).toBe("audio/wav");
  expect(new Uint8Array(await restored.arrayBuffer())).toEqual(bytes);
});
