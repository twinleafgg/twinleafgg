import { forwardRef } from 'react';
import { TextField, type TextFieldProps } from '../ui/TextField';

export type ArenaFieldProps = Omit<TextFieldProps, 'label'> & {
  /** Required label for auth / form layouts. */
  label: NonNullable<TextFieldProps['label']>;
};

/** Auth/form alias for the shared login-styled `TextField`. */
export const ArenaField = forwardRef<HTMLInputElement, ArenaFieldProps>(function ArenaField(
  props,
  ref,
) {
  return <TextField ref={ref} {...props} />;
});
