import { cx } from '@/shared/text/cx';
import styles from './Switch.module.css';

interface SwitchProps {
  on: boolean;
  /** The ID of the text that names it. */
  labelledBy: string;
  /** The ID of the text that explains it, read out after its name. */
  describedBy?: string;
  /** What it is on, as named in Figma. */
  surface?: 'paper' | 'dark';
  onChange: (on: boolean) => void;
}

/** Turns something on or off. */
export function Switch({ on, labelledBy, describedBy, surface = 'paper', onChange }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      className={cx(styles.switch, surface === 'dark' && styles.dark)}
      aria-checked={on}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onClick={() => onChange(!on)}
    />
  );
}
