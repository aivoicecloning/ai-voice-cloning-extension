const DELAYS = [0, 0.3, 0.6, 0.15, 0.45];

/** Moving bars: a recording is being made right now. */
export function SoundWave() {
  return (
    <span aria-hidden className="flex h-6 shrink-0 items-center gap-1">
      {DELAYS.map((delay) => (
        <span
          key={delay}
          style={{ animationDelay: `-${delay}s` }}
          className="h-full w-1 animate-sound-wave rounded-full bg-current"
        />
      ))}
    </span>
  );
}
