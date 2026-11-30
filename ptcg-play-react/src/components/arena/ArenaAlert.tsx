import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../utils/cn';

export type ArenaAlertProps = HTMLAttributes<HTMLParagraphElement> & {
  children: ReactNode;
};

/** Danger soft alert for form / page errors. */
export function ArenaAlert({ children, className, role = 'alert', ...props }: ArenaAlertProps) {
  return (
    <p className={cn('tl-alert', className)} role={role} {...props}>
      {children}
    </p>
  );
}
