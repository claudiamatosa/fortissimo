import { endOf } from '@claudiamatosa/fortissimo-core/score/items';
import type { WrittenNote } from '@claudiamatosa/fortissimo-core/score/types';
import styles from './TuneShape.module.css';

const WIDTH = 180;
const HEIGHT = 24;
/** Room for the thickness of the line. */
const EDGE = 2;
/** Tunes that hardly move don't fill the height, or a half step would look like a leap. In half steps. */
const LEAST = 7;

/** A tune as a small line that goes up and down, to tell it from others. Not to read. */
export function TuneShape({ notes }: { notes: WrittenNote[] }) {
  const pitches = notes.map((n) => n.midi);
  const [low, high] = [Math.min(...pitches), Math.max(...pitches)];
  const range = Math.max(LEAST, high - low);
  const middle = (low + high) / 2;
  const total = notes.length ? endOf(notes.at(-1)!) : 1;
  const x = (at: number) => (EDGE + (at / total) * (WIDTH - 2 * EDGE)).toFixed(1);
  const y = (midi: number) => (HEIGHT / 2 - ((midi - middle) / range) * (HEIGHT - 2 * EDGE)).toFixed(1);
  // From the middle of each note to the next, with the first and last as long as they sound.
  const points = notes.flatMap((note, i) => [
    ...(i === 0 ? [`${x(note.start)} ${y(note.midi)}`] : []),
    `${x(note.start + note.length / 2)} ${y(note.midi)}`,
    ...(i === notes.length - 1 ? [`${x(endOf(note))} ${y(note.midi)}`] : []),
  ]);
  return (
    <svg className={styles.shape} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
      {points.length > 0 && <path d={`M${points.join('L')}`} />}
    </svg>
  );
}
