import { useId } from 'react';
import shared from '@/design-system/shared.module.css';
import { cx } from '@/shared/text/cx';
import styles from './Choice.module.css';

const LAYOUTS = { segments: styles.segments, list: styles.list, menu: styles.menu };

interface ChoiceProps<T extends string> {
  label: string;
  /** The detail is shown at the end of the line, in a menu. */
  options: { value: T; label: string; detail?: string }[];
  value: T;
  onChange: (value: T) => void;
  /** Segments are side by side, a list has radio buttons, and a menu fills the line of what is chosen. */
  layout?: 'segments' | 'list' | 'menu';
  /** What it is on, as named in Figma. */
  surface?: 'paper' | 'dark';
  className?: string;
}

export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
  layout = 'segments',
  surface = 'paper',
  className,
}: ChoiceProps<T>) {
  const name = useId();
  return (
    <fieldset className={cx(styles.choice, LAYOUTS[layout], surface === 'dark' && styles.dark, className)}>
      <legend className={shared.visuallyHidden}>{label}</legend>
      {options.map((option) => (
        <label key={option.value} className={styles.option}>
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
          />
          <span>
            {option.label}
            {option.detail && <small>{option.detail}</small>}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
