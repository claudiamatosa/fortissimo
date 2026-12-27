import type { WrittenNote } from '@claudiamatosa/fortissimo-core/score/types';
import type { ReactNode } from 'react';
import { TuneShape } from '@/app/components/editor/TuneShape/TuneShape';
import { useT } from '@/i18n/useT';
import { cx } from '@/shared/text/cx';
import { formatTime } from '@/shared/text/format';
import styles from './TuneCard.module.css';

interface TuneCardProps {
  name: string;
  notes: WrittenNote[];
  seconds: number;
  /** It is in the score. */
  isChosen?: boolean;
  /** What pressing the card does. Without this, it can't be pressed. */
  onPress?: () => void;
  /** Pressing it shows or hides what can be done with it. */
  isOpen?: boolean;
  /** At the end of the first line, such as a button that plays it. */
  end?: ReactNode;
  /** What can be done with it, as buttons. */
  children?: ReactNode;
}

/** An ending or an idea, with the length and the shape of the tune. */
export function TuneCard({ name, notes, seconds, isChosen, onPress, isOpen, end, children }: TuneCardProps) {
  const t = useT();
  const about = (
    <>
      <span className={styles.line}>
        <strong translate="no">{name}</strong>
        <span>{notes.length ? formatTime(seconds) : t('tune.empty')}</span>
      </span>
      {notes.length > 0 && <TuneShape notes={notes} />}
    </>
  );
  return (
    <div className={cx(styles.card, isChosen && styles.chosen)} aria-current={isChosen || undefined}>
      {onPress ? (
        <button
          type="button"
          className={cx(styles.about, Boolean(end) && styles.narrow)}
          aria-expanded={isOpen}
          onClick={onPress}
        >
          {about}
        </button>
      ) : (
        <div className={styles.about}>{about}</div>
      )}
      {end && <div className={styles.end}>{end}</div>}
      {children && <div className={styles.actions}>{children}</div>}
    </div>
  );
}
