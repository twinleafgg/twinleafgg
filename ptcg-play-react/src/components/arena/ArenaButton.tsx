import {
  TwinleafCtaButton,
  type TwinleafCtaButtonProps,
  type TwinleafCtaVariant,
  twinleafCtaLabelStyles,
} from '../ui/TwinleafCtaButton';

export type ArenaButtonVariant = TwinleafCtaVariant;
export type ArenaButtonProps = TwinleafCtaButtonProps;

/**
 * Arena Hub CTA — wraps the shared Twinleaf CTA.
 * Arena Design System: `gold` = flat primary LED (Twinleaf green), `primary` = play CTA, `muted` = secondary.
 */
export function ArenaButton(props: ArenaButtonProps) {
  return <TwinleafCtaButton {...props} />;
}

export const arenaButtonLabelStyles = twinleafCtaLabelStyles;
