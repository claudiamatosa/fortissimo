import type { ButtonHTMLAttributes } from 'react';
import { cx } from '@/shared/text/cx';
import styles from './RecordButton.module.css';

interface RecordButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'className' | 'type'> {
  recording: boolean;
  /** Beats that are left before it starts, in place of the square. */
  count?: number;
  /** What pressing it does now, such as "Stop recording". */
  'aria-label': string;
}

/** Starts and stops the microphone. A dot before, and a square while it records. */
export function RecordButton({ recording, count, ...rest }: RecordButtonProps) {
  return (
    <button type="button" className={styles.recordButton} {...rest}>
      <span className={cx(styles.mark, recording && styles.square, count !== undefined && styles.count)} aria-hidden>
        {count}
      </span>
    </button>
  );
}
