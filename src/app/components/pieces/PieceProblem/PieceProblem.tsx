import { Button } from '@/design-system/components/actions/Button/Button';
import { Notice } from '@/design-system/components/feedback/Notice/Notice';
import { useT } from '@/i18n/useT';
import { pieceOf } from '@/logic/pieces/catalogue';
import { useProjectStore } from '@/logic/project/projectStore';
import styles from './PieceProblem.module.css';

/** Over the end of the page, when the music of a chosen piece couldn't be loaded. */
export function PieceProblem() {
  const t = useT();
  const { pieceProblem, choosePiece, dismissPieceProblem } = useProjectStore();
  const piece = pieceOf(pieceProblem);
  if (!piece) return null;
  return (
    <div className={styles.problem}>
      <Notice
        className={styles.notice}
        title={t('pieces.failedTitle')}
        actions={
          <>
            <Button onClick={dismissPieceProblem}>{t('copy.later')}</Button>
            <Button appearance="primary" onClick={() => void choosePiece(piece.id)}>
              {t('action.tryAgain')}
            </Button>
          </>
        }
      >
        {t('pieces.failedText', { title: piece.title })}
      </Notice>
    </div>
  );
}
