export const MAX_SECONDS = 30;

type Events = {
  started(): void;
  progress(seconds: number, level: number): void;
  ready(file: File, seconds: number): void;
  denied(): void;
};

/** The gain says how many times louder the microphone is recorded, and can be changed while it is. */
export type StartCapture = (events: Events, gain: number) => { finish(): void; dispose(): void; setGain(gain: number): void };

type Devices = {
  open(): Promise<MediaStream>;
  context(): AudioContext;
  limiter(context: AudioContext): AudioNode;
  recorder(stream: MediaStream): MediaRecorder;
  now(): number;
};

/** Keeps loud words from crackling when a quiet microphone is made louder. */
function limit(context: AudioContext) {
  return new DynamicsCompressorNode(context, { threshold: -3, knee: 0, ratio: 20, attack: 0.002, release: 0.1 });
}

export function makeCapture(devices: Devices): StartCapture {
  return (events, initialGain) => {
    let gain = initialGain;
    let amplifier: GainNode | undefined;
    let closed = false;
    let media: MediaRecorder | undefined;
    let stream: MediaStream | undefined;
    let context: AudioContext | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;

    function dispose() {
      if (closed) return;
      closed = true;
      clearInterval(timer);
      if (media) {
        media.onstop = media.ondataavailable = media.onerror = null;
        if (media.state === "recording") {
          try { media.stop(); } catch { /* Still release the stream below. */ }
        }
      }
      stream?.getTracks().forEach(track => track.stop());
      void context?.close().catch(() => {});
    }

    function fail() {
      if (closed) return;
      dispose();
      events.denied();
    }

    function finish() {
      if (media?.state === "recording") {
        try { media.stop(); } catch { fail(); }
      }
    }

    function setGain(next: number) {
      gain = next;
      if (amplifier) amplifier.gain.value = next;
    }

    async function open() {
      const input = await devices.open();
      if (closed) {
        input.getTracks().forEach(track => track.stop());
        return;
      }
      stream = input;
      context = devices.context();
      // A context made after the question about the microphone may be waiting for a click.
      void context.resume().catch(() => {});
      const analyser = context.createAnalyser();
      const output = context.createMediaStreamDestination();
      output.channelCount = 1;
      amplifier = context.createGain();
      amplifier.gain.value = gain;
      const limiter = devices.limiter(context);
      context.createMediaStreamSource(input).connect(amplifier).connect(limiter);
      limiter.connect(analyser);
      limiter.connect(output);
      const samples = new Float32Array(analyser.fftSize);
      const chunks: Blob[] = [];
      const recorder = devices.recorder(output.stream);
      media = recorder;
      const start = devices.now();
      const elapsed = () => (devices.now() - start) / 1000;
      recorder.onerror = fail;
      // The recorder listens to the context, which would go on in silence when the microphone is unplugged.
      input.getTracks().forEach(track => { track.onended = finish; });
      recorder.ondataavailable = ({ data }) => chunks.push(data);
      recorder.onstop = () => {
        if (closed) return;
        dispose();
        events.ready(new File(chunks, "recording", { type: recorder.mimeType }), elapsed());
      };
      recorder.start();
      events.started();
      timer = setInterval(() => {
        analyser.getFloatTimeDomainData(samples);
        const seconds = elapsed();
        events.progress(seconds, Math.min(1, Math.max(...samples.map(Math.abs)) * 1.5));
        if (seconds >= MAX_SECONDS) finish();
      }, 100);
    }

    void open().catch(fail);
    return { finish, dispose, setGain };
  };
}

export const browserCapture = makeCapture({
  open: () => navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false } }),
  context: () => new AudioContext(),
  limiter: limit,
  recorder: (stream) => new MediaRecorder(stream),
  now: () => performance.now(),
});
