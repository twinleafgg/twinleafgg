import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../utils/cn';
import styles from './ArenaBrand.module.css';

export type ArenaBrandProps = HTMLAttributes<HTMLDivElement> & {
  /** Wordmark text. Defaults to twinleaf.gg. */
  title?: ReactNode;
  /** Cyan uppercase line under the wordmark. */
  subtitle?: ReactNode;
};

/** Hero brand block for auth / marketing surfaces. */
export function ArenaBrand({
  title = 'twinleaf.gg',
  subtitle,
  className,
  ...props
}: ArenaBrandProps) {
  return (
    <div className={cn(styles.root, className)} {...props}>
      <p className="tl-brand">{title}</p>
      {subtitle ? <p className="tl-eyebrow">{subtitle}</p> : null}
    </div>
  );
}
