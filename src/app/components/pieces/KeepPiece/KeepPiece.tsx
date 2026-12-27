import { Button } from '@/design-system/components/actions/Button/Button';
import { Notice } from '@/design-system/components/feedback/Notice/Notice';
import shared from '@/design-system/shared.module.css';
import { useT } from '@/i18n/useT';
import { useOpenProject, useProjectStore } from '@/logic/project/projectStore';
import { cx } from '@/shared/text/cx';
import styles from './KeepPiece.module.css';

/**
 * At the end of the music of a ready-made piece that isn't among the songs: whether to add it. After "Not now", the bar
 * at the bottom still offers it. Any change adds the piece as well, and then the notice says so until it is closed.
 * `below` puts it under the music rather than over it, for the editor, which has messages there.
 */
export function KeepPiece({ below }: { below?: boolean }) {
  const t = useT();
  const { keepPiece, skipPiece, addedPiece, dismissAddedPiece } = useProjectStore();
  const { project } = useOpenProject();
  const added = addedPiece?.id === project.id ? addedPiece.how : undefined;
  if (added === 'asked')
    return (
      <p className={shared.visuallyHidden} role="status">
        {t('pieces.keep.added')}
      </p>
    );
  if (!added && project.unkept !== 'asking') return null;
  return (
    <div className={cx(styles.keep, below && styles.below)}>
      <Notice
        // Read out again when the question makes way for the answer.
        key={added}
        kind="reminder"
        className={styles.notice}
        title={t(added ? 'pieces.keep.added' : 'pieces.keep.title')}
        actions={
          added ? (
            <Button appearance="on-dark" onClick={dismissAddedPiece}>
              {t('pieces.keep.close')}
            </Button>
          ) : (
            <>
              <Button appearance="quiet" onClick={skipPiece}>
                {t('pieces.keep.notNow')}
              </Button>
              <Button appearance="on-dark" onClick={keepPiece}>
                {t('pieces.keep.add')}
              </Button>
            </>
          )
        }
      >
        {t(added ? 'pieces.keep.addedText' : 'pieces.keep.text')}
      </Notice>
    </div>
  );
}
