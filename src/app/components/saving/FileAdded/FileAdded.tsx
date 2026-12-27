import { Button } from '@/design-system/components/actions/Button/Button';
import { Notice } from '@/design-system/components/feedback/Notice/Notice';
import { useT } from '@/i18n/useT';
import { useOpenProject, useProjectStore } from '@/logic/project/projectStore';
import styles from './FileAdded.module.css';

/**
 * Right after a song is opened from a file: the song is now in this browser, and that is where changes are saved. Whether
 * "Save file" can put them in the same file depends on the browser. Shown until it is closed.
 */
export function FileAdded() {
  const t = useT();
  const { opened, dismissOpened } = useProjectStore();
  const { project } = useOpenProject();
  if (opened?.id !== project.id) return null;
  return (
    <div className={styles.added}>
      <Notice
        kind="reminder"
        icon="save"
        className={styles.notice}
        title={t('opened.title')}
        actions={
          <Button appearance="on-dark" onClick={dismissOpened}>
            {t('opened.close')}
          </Button>
        }
      >
        {t(opened.linked ? 'opened.linked' : 'opened.unlinked')}
      </Notice>
    </div>
  );
}
