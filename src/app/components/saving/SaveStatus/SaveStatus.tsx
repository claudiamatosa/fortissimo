import { useEffect, useState } from 'react';
import { useFileText } from '@/app/hooks/useFileText';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import shared from '@/design-system/shared.module.css';
import { useT } from '@/i18n/useT';
import { isExample } from '@/logic/project/example';
import { isBlank } from '@/logic/project/newSong';
import { useOpenProject, useProjectStore } from '@/logic/project/projectStore';
import { cx } from '@/shared/text/cx';
import styles from './SaveStatus.module.css';

/** How long the words about a saved file stay in the announcement, so that the next save is read out again. */
const ANNOUNCED_FOR = 4000;

/**
 * Two things that are easy to take for one: whether the latest changes are saved in this browser, which happens by
 * itself, and whether the file has them, which takes the button beside it. A phone has room for one, so it shows the
 * file, or the browser when that has a problem. Not announced, because it changes after every edit; only a file that
 * was just saved is, as nothing else says so when it is written in place. A problem also shows SaveProblem.
 */
export function SaveStatus() {
  const t = useT();
  const { saving, fileSaving, fileSavedAt, saveFile, keepPiece } = useProjectStore();
  const [announced, setAnnounced] = useState<number>();
  const isNew = fileSavedAt !== undefined && fileSavedAt !== announced && Date.now() - fileSavedAt < ANNOUNCED_FOR;
  useEffect(() => {
    if (!isNew) return;
    const timer = setTimeout(() => setAnnounced(fileSavedAt), ANNOUNCED_FOR);
    return () => clearTimeout(timer);
  }, [isNew, fileSavedAt]);
  const { project } = useOpenProject();
  const fileText = useFileText();
  // An empty page isn't kept, and there is nothing to lose. Neither is the example of a walkthrough.
  if (isBlank(project) || isExample(project)) return null;
  if (project.unkept)
    return (
      <p className={styles.saveStatus}>
        <span className={cx(styles.status, styles.unkept)} data-testid="save-status">
          {t('save.unkept')}
        </span>
        <button type="button" onClick={keepPiece}>
          <Icon name="plus" className={styles.icon} />
          <span>{t('pieces.keep.add')}</span>
        </button>
      </p>
    );
  const state = saving === 'saved' || saving === 'saving' ? saving : 'problem';
  return (
    <p className={cx(styles.saveStatus, state === 'problem' && styles.withProblem)}>
      <span className={styles.status}>
        <span className={cx(styles.browser, state === 'problem' && styles.problem)} data-testid="save-status">
          {state === 'problem' ? (
            <>
              <span className={styles.wide}>{t('save.problemHere')}</span>
              <span className={styles.narrow}>{t('save.problem')}</span>
            </>
          ) : (
            t(`save.${state}`)
          )}
        </span>
        <span className={styles.dot} aria-hidden="true">
          ·
        </span>
        <span className={styles.file} data-testid="file-status">
          {fileSaving === 'saving' ? t('file.saving') : fileText(project.copy, 'status')}
        </span>
      </span>
      <button type="button" onClick={saveFile}>
        <Icon name="save" className={styles.icon} />
        <span>{t('file.save')}</span>
      </button>
      <span aria-live="polite" className={shared.visuallyHidden} data-testid="file-announcement">
        {isNew ? t('file.saved') : null}
      </span>
    </p>
  );
}
