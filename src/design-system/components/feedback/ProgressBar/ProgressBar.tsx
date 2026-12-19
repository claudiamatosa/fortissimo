import { cx } from '@/shared/text/cx';
import styles from './ProgressBar.module.css';

interface ProgressBarProps {
  label: string;
  percent: number;
  /** What it is on, as named in Figma. */
  surface?: 'paper' | 'bar';
}

export function ProgressBar({ label, percent, surface = 'paper' }: ProgressBarProps) {
  return (
    <div
      className={cx(styles.progressBar, surface === 'bar' && styles.onBar)}
      role="progressbar"
      aria-label={label}
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <span style={{ width: `${percent}%` }} />
    </div>
  );
}
