import { MovementHeading } from '@/app/components/score/MovementHeading/MovementHeading';
import type { DrawnHeading, DrawnMeasure } from '@/app/components/score/ScoreView/useDrawnScore';
import styles from './MovementHeadings.module.css';

interface MovementHeadingsProps {
  headings: DrawnHeading[];
  /** The drawn lines, to line each heading up with the start of the line under it. */
  measures: DrawnMeasure[];
  /** Chooses a movement from its heading, as in the editor. */
  onChoose?: (measure: number) => void;
}

/**
 * The titles of the movements, each over its first line, where the drawn words of the title were. They are outside the
 * picture of the music, so that screen readers find them.
 */
export function MovementHeadings({ headings, measures, onChoose }: MovementHeadingsProps) {
  return headings.map((heading) => (
    <MovementHeading
      key={heading.title + heading.top}
      title={heading.title}
      measure={heading.measure}
      onChoose={onChoose}
      className={styles.heading}
      style={{ top: `${heading.top}px`, left: `${lineStart(measures, heading)}px` }}
    />
  ));
}

/** Where the line under a heading starts, so that the heading lines up with the clef, as printed. */
function lineStart(measures: DrawnMeasure[], { top: from, left }: DrawnHeading) {
  const below = measures.filter((m) => m.top > from);
  if (!below.length) return left;
  const top = Math.min(...below.map((m) => m.top));
  return Math.min(...below.filter((m) => m.top === top).map((m) => m.left));
}
