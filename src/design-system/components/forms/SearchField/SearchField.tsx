import type { Ref } from 'react';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import { cx } from '@/shared/text/cx';
import styles from './SearchField.module.css';

interface SearchFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** For going to the field from a shortcut. */
  ref?: Ref<HTMLInputElement>;
  className?: string;
}

/** Finds things while someone types. On the pink bar. */
export function SearchField({ label, value, onChange, ref, className }: SearchFieldProps) {
  return (
    <div className={cx(styles.searchField, className)}>
      <Icon name="search" className={styles.icon} />
      <input
        ref={ref}
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        autoComplete="off"
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') onChange('');
        }}
      />
    </div>
  );
}
