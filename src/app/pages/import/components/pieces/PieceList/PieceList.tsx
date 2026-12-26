import { useId } from 'react';
import { LEVELS, type Piece } from '@/core/pieces/catalogue';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import shared from '@/design-system/shared.module.css';
import { useT } from '@/i18n/useT';
import styles from './PieceList.module.css';

interface PieceListProps {
  /** Those that aren't among the songs. */
  pieces: Piece[];
  /** The piece whose music is being loaded. */
  choosing?: string;
  onChoose: (id: string) => void;
}

/** Under the box for files: the pieces that are ready to play, by level. */
export function PieceList({ pieces, choosing, onChoose }: PieceListProps) {
  const t = useT();
  const id = useId();
  if (!pieces.length) return null;
  return (
    <section className={styles.pieces} aria-labelledby={id}>
      <h2 id={id}>{t('pieces.startReady')}</h2>
      <div className={styles.levels}>
        {LEVELS.map((level) => {
          const ofLevel = pieces.filter((piece) => piece.level === level);
          return (
            ofLevel.length > 0 && (
              <div key={level}>
                <h3 id={`${id}-${level}`}>{t(`pieces.level.${level}`)}</h3>
                <ul aria-labelledby={`${id}-${level}`}>
                  {ofLevel.map((piece) => (
                    <li key={piece.id}>
                      <button
                        type="button"
                        aria-busy={choosing === piece.id || undefined}
                        onClick={() => onChoose(piece.id)}
                      >
                        <span className={styles.play}>
                          <Icon name="play" />
                        </span>
                        <span className={styles.words} translate="no">
                          <strong>{piece.title}</strong>
                          <span className={shared.visuallyHidden}>,</span> <span>{piece.composer}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )
          );
        })}
      </div>
      <p className={shared.visuallyHidden} role="status">
        {choosing && t('songs.opening')}
      </p>
    </section>
  );
}
