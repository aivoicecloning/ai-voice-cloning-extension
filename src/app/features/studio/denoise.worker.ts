import load from "@jitsi/rnnoise-wasm/dist/rnnoise.js";
import wasmUrl from "@jitsi/rnnoise-wasm/dist/rnnoise.wasm?url";
import { FRAME, monoWav, reduceNoise } from "./noise-reduction";

async function denoise(input: Float32Array) {
  const rnnoise = await load({ locateFile: () => wasmUrl });
  const state = rnnoise._rnnoise_create(0);
  const pointer = rnnoise._malloc(FRAME * Float32Array.BYTES_PER_ELEMENT);
  if (!state || !pointer) throw new Error("RNNoise initialization failed");
  try {
    const buffer = rnnoise.HEAPF32.subarray(pointer / 4, pointer / 4 + FRAME);
    return monoWav(reduceNoise(input, (frame) => {
      buffer.set(frame);
      rnnoise._rnnoise_process_frame(state, pointer, pointer);
      frame.set(buffer);
    }));
  } finally {
    rnnoise._free(pointer);
    rnnoise._rnnoise_destroy(state);
  }
}

self.onmessage = ({ data }: MessageEvent<Float32Array>) => {
  void denoise(data).then((file) => self.postMessage(file), () => self.postMessage(null));
};
