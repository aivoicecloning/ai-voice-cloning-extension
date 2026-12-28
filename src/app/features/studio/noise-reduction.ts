export const RATE = 48000;
export const FRAME = 480;

/** RNNoise 0.1 returns the previous 10 ms. Flush the last frame and mix only aligned samples. */
export function reduceNoise(input: Float32Array, processFrame: (frame: Float32Array) => void) {
  const frame = new Float32Array(FRAME);
  const output = new Float32Array(input.length);
  let peak = 1;
  for (let offset = 0; offset < input.length + FRAME; offset += FRAME) {
    for (let i = 0; i < FRAME; i++) frame[i] = (input[offset + i] ?? 0) * 32768;
    processFrame(frame);
    if (!offset) continue;
    const start = offset - FRAME;
    for (let i = 0; i < FRAME && start + i < input.length; i++) {
      // Keep some of the original, especially for quiet consonants.
      const sample = 0.9 * frame[i] / 32768 + 0.1 * input[start + i];
      output[start + i] = sample;
      peak = Math.max(peak, Math.abs(sample));
    }
  }
  if (!Number.isFinite(peak)) throw new Error("Invalid audio");
  if (peak > 1) for (let i = 0; i < output.length; i++) output[i] /= peak;
  return output;
}

export function monoWav(samples: Float32Array) {
  const size = samples.length * 2;
  const wav = new DataView(new ArrayBuffer(44 + size));
  wav.setUint32(0, 0x52494646); // RIFF
  wav.setUint32(4, 36 + size, true);
  wav.setUint32(8, 0x57415645); // WAVE
  wav.setUint32(12, 0x666d7420); // fmt
  wav.setUint32(16, 16, true);
  wav.setUint16(20, 1, true);
  wav.setUint16(22, 1, true);
  wav.setUint32(24, RATE, true);
  wav.setUint32(28, RATE * 2, true);
  wav.setUint16(32, 2, true);
  wav.setUint16(34, 16, true);
  wav.setUint32(36, 0x64617461); // data
  wav.setUint32(40, size, true);
  samples.forEach((sample, i) => wav.setInt16(44 + 2 * i, Math.round(sample * 32767), true));
  return new File([wav.buffer], "denoised.wav", { type: "audio/wav" });
}
