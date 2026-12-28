import { useEffect, useState } from "react";
import { MAX_SECONDS } from "./capture";
import { RATE } from "./noise-reduction";

async function readSample(file: File, signal: AbortSignal) {
  const context = new OfflineAudioContext(1, 1, RATE);
  const audio = await context.decodeAudioData(await file.arrayBuffer());
  signal.throwIfAborted();
  const length = Math.min(audio.length, RATE * MAX_SECONDS);
  const mono = new Float32Array(length);
  for (let channel = 0; channel < audio.numberOfChannels; channel++) {
    const data = audio.getChannelData(channel);
    for (let i = 0; i < length; i++) mono[i] += data[i] / audio.numberOfChannels;
  }
  return mono;
}

type Result = { source: File; file?: File };

export function useDenoise(recording?: File) {
  const [enabled, setEnabled] = useState(false);
  const [result, setResult] = useState<Result>();
  const current = result?.source === recording ? result : undefined;
  const pending = enabled && !current;

  useEffect(() => {
    if (!pending || !recording) return;
    const controller = new AbortController();
    let worker: Worker | undefined;
    const finish = (file?: File) => {
      if (controller.signal.aborted) return;
      controller.abort();
      if (!file) setEnabled(false);
      setResult({ source: recording, file });
    };
    const timeout = setTimeout(() => finish(), 30000);
    void readSample(recording, controller.signal).then((samples) => {
      controller.signal.throwIfAborted();
      worker = new Worker(new URL("./denoise.worker.ts", import.meta.url));
      worker.onmessage = ({ data }) => finish(data ?? undefined);
      worker.onerror = worker.onmessageerror = () => finish();
      worker.postMessage(samples, [samples.buffer]);
    }).catch(() => finish());
    return () => {
      controller.abort();
      clearTimeout(timeout);
      worker?.terminate();
    };
  }, [pending, recording]);

  return {
    enabled, pending,
    failed: !!current && !current.file,
    selected: enabled ? current?.file : recording,
    select(value: boolean) {
      if (!current?.file) setResult(undefined);
      setEnabled(value);
    },
    reset() {
      setResult(undefined);
      setEnabled(false);
    },
  };
}
