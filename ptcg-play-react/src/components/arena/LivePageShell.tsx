import type { ReactNode } from 'react';
import { ArenaPage } from './ArenaPage';
import { HubHeader } from './HubHeader';
import { LiveDock } from './LiveDock';
import { cn } from '../../utils/cn';
import styles from './LivePageShell.module.css';

export type LivePageShellProps = {
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  /** Show PTCG Live–style bottom dock. Default true. */
  dock?: boolean;
};

/** Shared Live hub chrome: stadium atmosphere, hub header, optional dock. */
export function LivePageShell({
  children,
  className,
  bodyClassName,
  dock = true,
}: LivePageShellProps) {
  return (
    <ArenaPage className={cn(styles.page, className)} chrome={false}>
      <div className={styles.atmosphere} aria-hidden>
        <div className={styles.stadiumGlow} />
        <div className={styles.floorFade} />
        <div className={styles.vignette} />
      </div>
      <HubHeader className={styles.header} />
      <div className={cn(styles.body, bodyClassName)}>{children}</div>
      {dock ? <LiveDock /> : null}
    </ArenaPage>
  );
}
