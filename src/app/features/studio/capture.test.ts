import { expect, test, vi } from "vitest";
import { makeCapture, MAX_SECONDS } from "./capture";

function rig() {
  const stop = vi.fn();
  const close = vi.fn(async () => {});
  const amplifier = { gain: { value: 1 }, connect: (next: unknown) => next };
  const recorded = {};
  const recorder = vi.fn();
  const callbacks = { started: vi.fn(), denied: vi.fn(), ready: vi.fn(), progress: vi.fn() };
  const media = {
    state: "recording", start: vi.fn(), onstop: () => {},
    stop() { this.state = "inactive"; this.onstop(); },
  };
  const start = makeCapture({
    open: async () => ({ getTracks: () => [{ stop }] }) as unknown as MediaStream,
    context: () => ({
      createAnalyser: () => ({ fftSize: 8, getFloatTimeDomainData() {} }),
      createMediaStreamSource: () => ({ connect: (next: unknown) => next }),
      createGain: () => amplifier,
      createMediaStreamDestination: () => ({ stream: recorded }),
      resume: async () => {}, close,
    }) as unknown as AudioContext,
    limiter: () => ({ connect() {} }) as unknown as AudioNode,
    recorder: (stream) => { recorder(stream); return media as unknown as MediaRecorder; },
    now: Date.now,
  });
  return { amplifier, recorded, recorder, media, start, stop, close, callbacks };
}

test("grant after disposal releases input without starting", async () => {
  const r = rig();
  r.start(r.callbacks, 1).dispose();
  await Promise.resolve();
  expect(r.stop).toHaveBeenCalledOnce();
  expect(r.media.start).not.toHaveBeenCalled();
});

test("start failure releases all acquired resources", async () => {
  const r = rig();
  r.media.state = "inactive";
  r.media.start.mockImplementation(() => { throw Error("unsupported"); });
  r.start(r.callbacks, 1);
  await vi.waitFor(() => expect(r.callbacks.denied).toHaveBeenCalledOnce());
  expect(r.stop).toHaveBeenCalledOnce();
  expect(r.close).toHaveBeenCalledOnce();
});

test("time limit finishes once, even when disposed again", async () => {
  vi.useFakeTimers();
  try {
    const r = rig();
    const handle = r.start(r.callbacks, 1);
    await vi.advanceTimersByTimeAsync(MAX_SECONDS * 1000 + 200);
    handle.dispose();
    expect(r.callbacks.ready).toHaveBeenCalledOnce();
    expect(r.stop).toHaveBeenCalledOnce();
    expect(r.close).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  } finally {
    vi.useRealTimers();
  }
});

test("the louder sound is recorded, and the volume can be changed meanwhile", async () => {
  const r = rig();
  const handle = r.start(r.callbacks, 2);
  handle.setGain(4);
  await vi.waitFor(() => expect(r.callbacks.started).toHaveBeenCalledOnce());
  expect(r.recorder).toHaveBeenCalledWith(r.recorded);
  expect(r.amplifier.gain.value).toBe(4);
  handle.setGain(8);
  expect(r.amplifier.gain.value).toBe(8);
  handle.dispose();
});
