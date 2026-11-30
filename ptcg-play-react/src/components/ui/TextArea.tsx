import { forwardRef, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { cn } from '../../utils/cn';
import styles from './TextField.module.css';

export type TextAreaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'> & {
  id: string;
  label?: ReactNode;
  hint?: ReactNode;
  rootClassName?: string;
  labelClassName?: string;
  inputClassName?: string;
};

/** Shared Twinleaf textarea — same chrome as `TextField` / login inputs. */
export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(function TextArea(
  { id, label, hint, rootClassName, labelClassName, inputClassName, className, ...textareaProps },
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
      <textarea
        ref={ref}
        id={id}
        className={cn('tl-input', 'tl-textarea', inputClassName, className)}
        {...textareaProps}
      />
      {hint ? <div className={cn('tl-caption', styles.hint)}>{hint}</div> : null}
    </div>
  );
});
