const BARS = 28;
const HEIGHT = 32;

/** A waveform that is always the same for the same seed, so that a voice can be recognised by its picture. */
export function Voiceprint({ seed, className }: { seed: string; className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${BARS * 4} ${HEIGHT}`}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden
    >
      <path d={drawBars(seed)} />
    </svg>
  );
}

function drawBars(seed: string): string {
  let hash = 2166136261;
  for (const char of seed) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);

  let path = "";
  for (let index = 0; index < BARS; index++) {
    hash = Math.imul(hash ^ (hash >>> 15), 2246822507) + index;
    const noise = ((hash >>> 8) & 255) / 255;
    const envelope = Math.sin(((index + 1) / (BARS + 1)) * Math.PI);
    const height = Math.round(HEIGHT * (0.12 + 0.88 * noise * envelope));
    path += `M${index * 4 + 2} ${(HEIGHT - height) / 2}v${height}`;
  }
  return path;
}
