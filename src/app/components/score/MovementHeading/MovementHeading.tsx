import type { CSSProperties } from 'react';
import { cx } from '@/shared/text/cx';
import styles from './MovementHeading.module.css';

interface MovementHeadingProps {
  /** As the original writes it, such as "II. Andante". */
  title: string;
  /** Where the movement starts, counted from 0. */
  measure?: number;
  /** Makes the title a button, which chooses the movement. The heading stays a heading. */
  onChoose?: (measure: number) => void;
  className?: string;
  style?: CSSProperties;
}

/** The name or number of a movement, above its first line of music. */
export function MovementHeading({ title, measure, onChoose, className, style }: MovementHeadingProps) {
  return (
    <h2 className={cx(styles.heading, className)} style={style} translate="no" data-movement={measure}>
      {onChoose && measure !== undefined ? (
        <button type="button" className={styles.choose} onClick={() => onChoose(measure)}>
          {title}
        </button>
      ) : (
        title
      )}
    </h2>
  );
}
