import { cx } from '@/shared/text/cx';
import styles from './Slider.module.css';

interface SliderProps {
  label: string;
  /** The value in words, for screen readers. */
  valueText: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
  /** What it is on, as named in Figma. */
  surface?: 'paper' | 'bar';
  disabled?: boolean;
  className?: string;
}

/** A value to drag along a line, with the part before it filled in. The arrow keys change it by one step. */
export function Slider({
  label,
  valueText,
  min,
  max,
  step,
  value,
  onChange,
  surface = 'paper',
  disabled,
  className,
}: SliderProps) {
  return (
    <input
      type="range"
      className={cx(styles.slider, surface === 'bar' && styles.bar, className)}
      disabled={disabled}
      aria-label={label}
      aria-valuetext={valueText}
      min={min}
      max={max}
      step={step}
      value={value}
      style={{ '--filled': `${(100 * (value - min)) / (max - min || 1)}%` } as React.CSSProperties}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  );
}
