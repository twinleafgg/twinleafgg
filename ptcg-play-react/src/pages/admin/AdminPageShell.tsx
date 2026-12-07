import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { LivePageShell } from '../../components/arena';
import { playSfx } from '../../sfx';
import styles from './AdminPages.module.css';

export type AdminPageShellProps = {
  title: ReactNode;
  sub?: ReactNode;
  /** Quiet back link shown above the title (e.g. Admin hub). */
  backHref?: string;
  backLabel?: string;
  actions?: ReactNode;
  children: ReactNode;
};

/** Live hub chrome + Twinleaf hero layout shared by all admin screens. */
export function AdminPageShell({
  title,
  sub,
  backHref,
  backLabel = 'Back',
  actions,
  children,
}: AdminPageShellProps) {
  return (
    <LivePageShell bodyClassName={styles.body}>
      <div className={styles.scroll}>
        <div className={styles.content}>
          <header className={styles.hero}>
            <div className={styles.heroCopy}>
              {backHref ? (
                <Link
                  className={styles.backLink}
                  to={backHref}
                  onClick={() => playSfx('uiNavslide')}
                >
                  <span aria-hidden>←</span>
                  {backLabel}
                </Link>
              ) : null}
              <div className={styles.heroTitleRow}>
                <h1 className={styles.title}>{title}</h1>
                {actions ? <div className={styles.heroActions}>{actions}</div> : null}
              </div>
              {sub ? <p className={styles.sub}>{sub}</p> : null}
            </div>
          </header>
          {children}
        </div>
      </div>
    </LivePageShell>
  );
}
