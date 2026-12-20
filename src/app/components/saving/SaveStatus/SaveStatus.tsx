import { useFileText } from '@/app/hooks/useFileText';
import { isExample } from '@/core/project/example';
import { isBlank } from '@/core/project/newSong';
import { useOpenProject, useProjectStore } from '@/core/project/projectStore';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import { useT } from '@/i18n/useT';
import { cx } from '@/shared/text/cx';
import styles from './SaveStatus.module.css';

/**
 * Two things that are easy to take for one: whether the latest changes are saved in this browser, which happens by
 * itself, and whether the file has them, which takes the button beside it. A phone has room for one, so it shows the
 * file, or the browser when that has a problem. Not announced, because it changes after every edit. A problem also
 * shows SaveProblem, which is.
 */
export function SaveStatus() {
  const t = useT();
  const { saving, fileSaving, saveFile } = useProjectStore();
  const { project } = useOpenProject();
  const fileText = useFileText();
  // An empty page isn't kept, and there is nothing to lose. Neither is the example of a walkthrough.
  if (isBlank(project) || isExample(project)) return null;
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
    </p>
  );
}
