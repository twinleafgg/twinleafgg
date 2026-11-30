import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../utils/cn';

export type ArenaPageProps = HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
  /** Fill the viewport (auth / loading interstitials). */
  viewport?: boolean;
  /** Center children vertically and horizontally. */
  centered?: boolean;
  /** Decorative corner wedges + halftone dots. Default true. */
  chrome?: boolean;
};

/** Night-backdrop page shell shared across Arena Hub screens. */
export function ArenaPage({
  children,
  className,
  viewport = false,
  centered = false,
  chrome = true,
  ...props
}: ArenaPageProps) {
  return (
    <div
      className={cn(
        'tl-page',
        viewport && 'tl-page--viewport',
        centered && 'tl-page--centered',
        className,
      )}
      {...props}
    >
      {chrome ? (
        <>
          <div className="tl-corner-tl" aria-hidden />
          <div className="tl-corner-br" aria-hidden />
          <div className="tl-dots" aria-hidden />
        </>
      ) : null}
      {children}
    </div>
  );
}
