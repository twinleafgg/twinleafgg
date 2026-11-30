import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '../../utils/cn';
import styles from './TextField.module.css';

export type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> & {
  id: string;
  /** Visible label above the control. Omit for search / compact fields (use aria-label). */
  label?: ReactNode;
  hint?: ReactNode;
  rootClassName?: string;
  labelClassName?: string;
  inputClassName?: string;
};

/** Shared Twinleaf text field — matches login/register Arena inputs (`tl-input`). */
export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { id, label, hint, rootClassName, labelClassName, inputClassName, className, ...inputProps },
  ref,
) {
  const showLabel = label != null && label !== false;

  return (
    <div className={cn(styles.root, rootClassName)}>
      {showLabel ? (
        <label className={cn('tl-label', styles.label, labelClassName)} htmlFor={id}>
          {label}
        </label>
      ) : null}
      <input
        ref={ref}
        id={id}
        className={cn('tl-input', inputClassName, className)}
        {...inputProps}
      />
      {hint ? <div className={cn('tl-caption', styles.hint)}>{hint}</div> : null}
    </div>
  );
});
