export interface PokeballIconProps {
  size?: number;
  className?: string;
  strokeWidth?: number;
  'aria-hidden'?: boolean | 'true' | 'false';
}

/** Outline Poké Ball used by the Live dock Games tab and matchmaking search spinner. */
export function PokeballIcon({
  size = 22,
  className,
  strokeWidth = 1.8,
  'aria-hidden': ariaHidden = true,
}: PokeballIconProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      aria-hidden={ariaHidden}
    >
      <circle cx="12" cy="12" r="8" />
      <path d="M4 12h16" />
      <circle cx="12" cy="12" r="2.5" fill="currentColor" />
    </svg>
  );
}
