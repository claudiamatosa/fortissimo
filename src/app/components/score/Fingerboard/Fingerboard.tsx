import { type Place, STRINGS, semitonesAbove } from '@claudiamatosa/fortissimo-core/score/strings';
import type { ViolinString } from '@claudiamatosa/fortissimo-core/score/types';
import type { CSSProperties } from 'react';
import { cx } from '@/shared/text/cx';
import styles from './Fingerboard.module.css';

interface FingerboardProps {
  /** The note that is played, and every place to show it at. */
  midi: number;
  places: Place[];
  /** The string it is played on. */
  current?: ViolinString;
}

/** Where the four fingers go in first position, in semitones above the open string. */
const FINGER_PLACES = [2, 4, 5, 7];
/** How much of a string is drawn: enough for first position and a little more, or for the highest notes. */
const SHORT = 0.644;
const LONG = 0.78;
const MOST_ON_SHORT = 17;
/** How thick each string is drawn, in pixels: the lower ones are thicker, as on a violin. */
const THICKNESS: Record<ViolinString, number> = { E: 1.6, A: 2.2, D: 2.8, G: 3.4 };

/**
 * The fingerboard from the side, with a finger on each string that is pressed. The string that is played is bolder,
 * which is all that shows an open string. The text beside it says the same.
 */
export function Fingerboard({ midi, places, current }: FingerboardProps) {
  const drawn = places.some(({ string }) => semitonesAbove(string, midi) > MOST_ON_SHORT) ? LONG : SHORT;
  /** Each octave halves what is left of the string. */
  const along = (semitones: number) => ({ '--along': (1 - 2 ** (-semitones / 12)) / drawn }) as CSSProperties;
  return (
    <div className={styles.board} aria-hidden="true" data-testid="fingerboard">
      <span className={styles.nut} />
      {FINGER_PLACES.map((semitones) => (
        <span key={semitones} className={styles.place} style={along(semitones)} />
      ))}
      {STRINGS.map((string) => {
        const place = places.find((p) => p.string === string);
        const above = semitonesAbove(string, midi);
        return (
          <div
            key={string}
            className={cx(styles.string, string === current && styles.played)}
            style={{ '--thickness': `${THICKNESS[string]}px` } as CSSProperties}
            data-played={string === current || undefined}
            translate="no"
          >
            {string}
            {place && above > 0 && (
              <span className={cx(styles.finger, string === current && styles.current)} style={along(above)}>
                {place.finger}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
