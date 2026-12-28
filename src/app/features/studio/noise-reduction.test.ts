import { expect, test } from "vitest";
import { FRAME, monoWav, RATE, reduceNoise } from "./noise-reduction";

test.each([1, FRAME, FRAME + 37, 2 * FRAME])("keeps the first and last of %i samples aligned", length => {
  const input = Float32Array.from({ length }, (_, i) => (i % 11 + 1) / 16);
  const original = input.slice();
  let previous = new Float32Array(FRAME);
  const output = reduceNoise(input, frame => {
    const next = frame.slice();
    frame.set(previous);
    previous = next;
  });
  expect(input).toEqual(original);
  expect(output).toEqual(original);
});

test("keeps ten percent of sounds removed by the model and scales PCM correctly", () => {
  const output = reduceNoise(Float32Array.of(-0.5, 0.25), frame => {
    if (frame[0]) expect(frame[0]).toBe(-16384);
    frame.fill(0);
  });
  expect(output).toEqual(Float32Array.of(-0.05, 0.025));
});

test("prevents clipping without changing the relative levels", () => {
  const output = reduceNoise(Float32Array.of(0, 0), frame => frame.set([65536, -32768]));
  expect(output).toEqual(Float32Array.of(1, -0.5));
  expect(() => reduceNoise(Float32Array.of(0), frame => frame.fill(NaN))).toThrow();
});

test("the preview is a mono 16-bit WAV at 48 kHz", async () => {
  const file = monoWav(Float32Array.of(-1, 0, 1));
  expect(file.type).toBe("audio/wav");
  const data = new DataView(await file.arrayBuffer());
  expect(data.byteLength).toBe(50);
  expect(data.getUint32(4, true)).toBe(42);
  expect(data.getUint16(22, true)).toBe(1);
  expect(data.getUint32(24, true)).toBe(RATE);
  expect(data.getUint16(34, true)).toBe(16);
  expect(data.getUint32(40, true)).toBe(6);
  expect(data.getInt16(44, true)).toBe(-32767);
  expect(data.getInt16(48, true)).toBe(32767);
});
