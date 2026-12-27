import { type DrawnMark, type PencilMark, pathOf } from '@claudiamatosa/fortissimo-core/score/marks';
import { cx } from '@/shared/text/cx';
import styles from './PencilMarks.module.css';

const COLOURS = { red: styles.red, blue: styles.blue };

interface PencilMarksProps {
  marks: { mark: Pick<PencilMark, 'id' | 'colour'>; drawn: DrawnMark }[];
  /** The number of the mark that is chosen, to rub out. */
  chosen?: number;
}

/** Pencil marks, drawn over the music. Whoever shows them says what they are in words. */
export function PencilMarks({ marks, chosen }: PencilMarksProps) {
  return (
    <svg className={styles.marks} aria-hidden="true" data-testid="pencil-marks">
      {marks.map(({ mark: { id, colour }, drawn: { lines, words, width } }) => {
        const path = lines.map(pathOf).join('');
        return (
          <g key={id} className={cx(COLOURS[colour], id === chosen && styles.chosen)} data-mark={id}>
            {path && id === chosen && <path className={styles.glow} d={path} strokeWidth={width * 5} />}
            {path && <path d={path} strokeWidth={width} />}
            {words && (
              <text x={words.x} y={words.y} style={{ fontSize: words.size }}>
                {words.text}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
