import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../utils/cn';
import styles from './ArenaPanel.module.css';

export type ArenaPanelVariant = 'framed' | 'glass';

export type ArenaPanelProps = HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
  /** `framed` = gold→cyan gradient frame; `glass` = cyan border (Paper login). */
  variant?: ArenaPanelVariant;
};

/** Framed / glass surface used for forms, tables, and chrome bars. */
export function ArenaPanel({
  children,
  className,
  variant = 'framed',
  ...props
}: ArenaPanelProps) {
  return (
    <div
      className={cn(
        'tl-panel',
        variant === 'glass' && 'tl-panel--glass',
        styles.root,
        className,
      )}
      {...props}
    >
      <div className={styles.inner}>{children}</div>
    </div>
  );
}
