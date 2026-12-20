import { memo, useId } from 'react';
import { useItemText } from '@/app/hooks/useItemText';
import { useViolins } from '@/app/hooks/useViolins';
import { endOf, isNote } from '@/core/score/items';
import type { MusicBar as Bar } from '@/core/score/musicBars';
import type { Violin } from '@/core/score/types';
import { useT } from '@/i18n/useT';
import styles from './MusicBar.module.css';

interface MusicBarProps {
  bar: Bar;
  /** Where playback is, in ticks, when it is in this bar. Other bars leave it out, so they are not drawn again. */
  position?: number;
  /** Names each violin, where both are listed. */
  named: boolean;
  onChoose: (start: number, violin: Violin) => void;
}

/** One bar in words: its heading, the signs at its start, a list of notes for each violin, then the signs at its end. */
export const MusicBar = memo(function MusicBar({ bar, position, named, onChoose }: MusicBarProps) {
  const t = useT();
  const text = useItemText();
  const { nameOf } = useViolins();
  const id = useId();
  const heading = t('panel.measure', { measure: bar.measure + 1 });
  return (
    <section className={styles.bar} aria-labelledby={`${id}-bar`}>
      <h3 id={`${id}-bar`}>{heading}</h3>
      <div className={styles.contents}>
        {bar.start.map((sign) => (
          <p key={sign} className={styles.sign}>
            {text.sign(sign)}
          </p>
        ))}
        {bar.lines.map(({ violin, items }) => (
          <div key={violin} className={styles.line}>
            {named && (
              <p id={`${id}-${violin}`} className={styles.violin}>
                {nameOf(violin)}
              </p>
            )}
            <ul className={styles.notes} aria-labelledby={named ? `${id}-${violin}` : undefined}>
              {items.map((facts) => {
                const { item } = facts;
                const isSounding =
                  position !== undefined && isNote(item) && item.start <= position && position < endOf(item);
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
                      {text.describeFully(facts, 'beat')}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
        {bar.end.map((sign) => (
          <p key={sign} className={styles.sign}>
            {text.sign(sign)}
          </p>
        ))}
      </div>
    </section>
  );
});
