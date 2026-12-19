import { useCopyText } from '@/app/hooks/useCopyText';
import { isExample } from '@/core/project/example';
import { isBlank } from '@/core/project/newSong';
import { useOpenProject, useProjectStore } from '@/core/project/projectStore';
import { useT } from '@/i18n/useT';
import { cx } from '@/shared/text/cx';
import styles from './SaveStatus.module.css';

/**
 * Where the song is kept, with the way to keep it somewhere safer. Not announced, because it changes after every edit.
 * A problem also shows SaveProblem, which is.
 */
export function SaveStatus() {
  const t = useT();
  const { saving, saveFile } = useProjectStore();
  const { project } = useOpenProject();
  const copyText = useCopyText();
  // An empty page isn't kept, and there is nothing to lose. Neither is the example of a walkthrough.
  if (isBlank(project) || isExample(project)) return null;
  const state = saving === 'saved' || saving === 'saving' ? saving : 'problem';
  return (
    <p className={styles.saveStatus}>
      <span className={cx(state === 'problem' && styles.problem)} data-testid="save-status">
        {state === 'saved' ? copyText(project.copy) : t(`save.${state}`)}
      </span>
      <button type="button" onClick={saveFile}>
        {t('file.copy')}
      </button>
    </p>
  );
}
