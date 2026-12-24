import { type ComponentProps, useId } from 'react';
import shared from '@/design-system/shared.module.css';
import { cx } from '@/shared/text/cx';
import styles from './TextField.module.css';

type TextFieldProps = Omit<ComponentProps<'input'>, 'id' | 'className' | 'type'> & {
  label: string;
  /** What is typed, for the right keyboard on phones, and to hide a key. */
  type?: 'text' | 'url' | 'password';
  className?: string;
  /** Takes the place of text: same font, with the words where they were. The label is only for screen readers. */
  inline?: boolean;
};

export function TextField({ label, className, inline, ...rest }: TextFieldProps) {
  const id = useId();
  return (
    <div className={cx(styles.textField, inline && styles.inline, className)}>
      <label htmlFor={id} className={cx(inline && shared.visuallyHidden)}>
        {label}
      </label>
      <input id={id} {...rest} />
    </div>
  );
}
