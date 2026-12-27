import { useCallback } from 'react';
import { ScoreExcerpt } from '@/app/components/score/ScoreExcerpt/ScoreExcerpt';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import shared from '@/design-system/shared.module.css';
import { useT } from '@/i18n/useT';
import type { Piece } from '@/logic/pieces/catalogue';
import { summaryOf } from '@/logic/pieces/summaries';
import styles from './PieceSheet.module.css';

interface PieceSheetProps {
  piece: Piece;
  /** The music is being loaded. */
  opening?: boolean;
  onChoose: () => void;
}

/** A sheet with the first bars of a piece that is ready to play. Pressing it opens the piece. */
export function PieceSheet({ piece, opening, onChoose }: PieceSheetProps) {
  const t = useT();
  const { id, title, composer, level } = piece;
  const score = useCallback(() => summaryOf(id).score, [id]);
  return (
    <div className={styles.sheet}>
      <button type="button" aria-busy={opening || undefined} onClick={onChoose}>
        <span className={styles.level}>{t(`pieces.level.${level}`)}</span> <strong translate="no">{title}</strong>
        <span className={shared.visuallyHidden} translate="no">
          , {composer}
        </span>
        <ScoreExcerpt score={score} lines={2} withTime />
        <span className={styles.play}>
          <Icon name="play" />
        </span>
      </button>
    </div>
  );
}
