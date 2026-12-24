type Props = { className?: string; strokeWidth?: number };

/** A turning ring: something is being done right now. */
export function Spinner({ className = "size-5", strokeWidth = 3 }: Props) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      aria-hidden
      className={`shrink-0 animate-spin ${className}`}
    >
      <circle cx="12" cy="12" r="10" className="opacity-25" />
      <path d="M12 2a10 10 0 0 1 10 10" />
    </svg>
  );
}
