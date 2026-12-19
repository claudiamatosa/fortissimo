import { cx } from '@/shared/text/cx';
import styles from './NoteProgress.module.css';

interface NoteProgressProps {
  /** What is on its way, such as "Opening your song…". */
  label: string;
}

/** The staff lines, a gap of 9 apart. */
const LINES = [22, 31, 40, 49, 58];
/** Where each head is, rising a line or a space at a time, and its stem on the right going up. */
const NOTES = [
  { x: 20, y: 58, open: true },
  { x: 52, y: 53.5 },
  { x: 86, y: 49 },
  { x: 108, y: 44.5 },
  { x: 142, y: 40 },
];
/** As wide as the tune, with a little room after it. */
const WIDTH = 164;
const STEM = 26;
/** Heads are nearly round, as engraved, and lean a little. */
const HEAD = { rx: 5.4, ry: 4.4 };
const stemX = (x: number) => x + HEAD.rx - 0.4;

/**
 * Shows that something is on its way: a short tune on a staff turns gold one note after another. A half note, a
 * quarter with a down-bow, two slurred eighths and a quarter. Still when motion is reduced.
 */
export function NoteProgress({ label }: NoteProgressProps) {
  const [, bowed, first, second] = NOTES;
  return (
    <div className={styles.noteProgress} role="status">
      <svg className={styles.staff} viewBox={`0 0 ${WIDTH} 72`} aria-hidden="true">
        {LINES.map((y) => (
          <line key={y} x1="0" x2={WIDTH} y1={y} y2={y} />
        ))}
        {NOTES.map(({ x, y, open }, i) => (
          <g key={x} data-note className={styles.note}>
            <line x1={stemX(x)} x2={stemX(x)} y1={y - 1.5} y2={y - STEM} />
            <ellipse
              className={cx(styles.head, open && styles.open)}
              cx={x}
              cy={y}
              rx={HEAD.rx}
              ry={HEAD.ry}
              transform={`rotate(-18 ${x} ${y})`}
            />
            {/* A down-bow over the second note. */}
            {i === 1 && (
              <>
                <path className={styles.mark} d={`M${bowed.x - 5} 15V8h11v7`} />
                <rect className={styles.beam} x={bowed.x - 5.75} y="7" width="12.5" height="3" />
              </>
            )}
            {/* The beam and slur of the two eighths, with the second of them. */}
            {i === 3 && (
              <>
                <polygon
                  className={styles.beam}
                  points={`${stemX(first.x) - 0.75},${first.y - STEM} ${stemX(second.x) + 0.75},${second.y - STEM} ${stemX(second.x) + 0.75},${second.y - STEM + 4} ${stemX(first.x) - 0.75},${first.y - STEM + 4}`}
                />
                <path
                  className={styles.mark}
                  d={`M${first.x - 2} ${first.y + 6}Q${(first.x + second.x) / 2} ${first.y + 14} ${second.x + 2} ${second.y + 6}`}
                />
              </>
            )}
          </g>
        ))}
      </svg>
      <p>{label}</p>
    </div>
  );
}
