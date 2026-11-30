import { LiveTabPill, type LiveTabPillProps } from './ui/LiveTabPill';

/** @deprecated Prefer `LiveTabPill` — kept for showcase/compat. */
export type FormatTabButtonProps = LiveTabPillProps;

/** @deprecated Prefer `LiveTabPill`. */
export function FormatTabButton(props: FormatTabButtonProps) {
  return <LiveTabPill {...props} />;
}
