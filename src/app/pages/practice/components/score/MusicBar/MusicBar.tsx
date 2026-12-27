import type { Violin } from '@claudiamatosa/fortissimo-core/score/types';
import { memo, useId } from 'react';
import styles from './MusicBar.module.css';

/** One bar, already in words, so that a bar is only drawn again when its own words or place change. */
export interface BarWords {
  /** Counted from 0. */
  measure: number;
  heading: string;
  /** The signs at its start and at its end. */
  start: string[];
  end: string[];
  lines: {
    violin: Violin;
    name: string;
    items: { start: number; end: number; isNote: boolean; label: string }[];
  }[];
}

interface MusicBarProps {
  words: BarWords;
  /** Where playback is, in ticks, when it is in this bar. Other bars leave it out, so they are not drawn again. */
  position?: number;
  /** Names each violin, where both are listed. */
  named: boolean;
  onChoose: (start: number, violin: Violin) => void;
}

/**
 * One bar in words: its heading, the signs at its start, a list of notes for each violin, then the signs at its end.
 * The bar has no name of its own, so screen readers announce only its heading, not a landmark as well.
 */
export const MusicBar = memo(function MusicBar({ words, position, named, onChoose }: MusicBarProps) {
  const id = useId();
  return (
    <section className={styles.bar}>
      <h3>{words.heading}</h3>
      <div className={styles.contents}>
        {words.start.map((sign) => (
          <p key={sign} className={styles.sign}>
            {sign}
          </p>
        ))}
        {words.lines.map(({ violin, name, items }) => (
          <div key={violin} className={styles.line}>
            {named && (
              <p id={`${id}-${violin}`} className={styles.violin}>
                {name}
              </p>
            )}
            <ul className={styles.notes} aria-labelledby={named ? `${id}-${violin}` : undefined}>
              {items.map((item) => {
                const isSounding =
                  position !== undefined && item.isNote && item.start <= position && position < item.end;
                return (
                  <li key={item.start}>
                    <button
                      type="button"
                      className={styles.note}
                      aria-current={isSounding || undefined}
                      data-note-start={item.start}
                      data-violin={violin}
                      onClick={() => onChoose(item.start, violin)}
                    >
                      {item.label}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
        {words.end.map((sign) => (
          <p key={sign} className={styles.sign}>
            {sign}
          </p>
        ))}
      </div>
    </section>
  );
});
