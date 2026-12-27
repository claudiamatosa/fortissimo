import { Button } from '@/design-system/components/actions/Button/Button';
import { Notice } from '@/design-system/components/feedback/Notice/Notice';
import { useT } from '@/i18n/useT';
import { useOpenProject, useProjectStore } from '@/logic/project/projectStore';
import styles from './CopyReminder.module.css';

/** After the first change to a song that has no copy: how to keep it safe. Shown until it is answered, once a song. */
export function CopyReminder() {
  const t = useT();
  const { saving, saveFile, skipCopy, addedPiece } = useProjectStore();
  const { project, changes } = useOpenProject();
  // A song that can't be kept here has a problem to solve first.
  const isKept = saving === 'saved' || saving === 'saving';
  // One thing at a time: a ready-made piece is added to the songs first, and the notice about that is closed.
  const isBeingAdded = project.unkept || (addedPiece?.id === project.id && addedPiece.how === 'changed');
  if (!isKept || isBeingAdded || !changes || project.copy || project.reminded) return null;
  return (
    <div className={styles.reminder}>
      <Notice
        kind="reminder"
        className={styles.notice}
        title={t('copy.title')}
        actions={
          <>
            <Button appearance="quiet" onClick={skipCopy}>
              {t('copy.later')}
            </Button>
            <Button appearance="on-dark" onClick={saveFile}>
              {t('file.save')}
            </Button>
          </>
        }
      >
        {t('copy.text')}
      </Notice>
    </div>
  );
}
