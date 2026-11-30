import { forwardRef, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '../../utils/cn';
import styles from './LiveTabPill.module.css';

export type LiveTabListProps = HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
};

/** Floating Twinleaf tab row (Decks format chips / Challenges hub tabs). */
export function LiveTabList({ children, className, role = 'tablist', ...props }: LiveTabListProps) {
  return (
    <div role={role} className={cn(styles.list, className)} {...props}>
      {children}
    </div>
  );
}

export type LiveTabPillProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  active?: boolean;
  /** Gold triangle caret on the active tab (default true when active). */
  caret?: boolean;
  children: ReactNode;
};

export const LiveTabPill = forwardRef<HTMLButtonElement, LiveTabPillProps>(function LiveTabPill(
  { active = false, caret, children, className, type = 'button', role = 'tab', ...props },
  ref,
) {
  const showCaret = caret ?? active;

  return (
    <button
      ref={ref}
      type={type}
      role={role}
      aria-selected={role === 'tab' ? active : undefined}
      className={cn(styles.pill, active && styles.active, className)}
      {...props}
    >
      {showCaret && active ? <span className={styles.caret} aria-hidden /> : null}
      <span className={styles.label}>{children}</span>
    </button>
  );
});
