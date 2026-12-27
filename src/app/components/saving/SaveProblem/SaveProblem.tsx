import { PATHS } from '@/app/routing/paths';
import { Button } from '@/design-system/components/actions/Button/Button';
import { ButtonLink } from '@/design-system/components/actions/ButtonLink/ButtonLink';
import { Notice } from '@/design-system/components/feedback/Notice/Notice';
import { useT } from '@/i18n/useT';
import { isCopied } from '@/logic/project/copy';
import { useProjectStore } from '@/logic/project/projectStore';
import styles from './SaveProblem.module.css';

/** Appears when the browser could not keep the latest changes, or when a file couldn't be written. */
export function SaveProblem() {
  const t = useT();
  const { saving, fileSaving, saveFile, dismissFileProblem, open } = useProjectStore();
  const isKept = saving !== 'no-space' && saving !== 'blocked';
  if (isKept && fileSaving === 'failed') {
    return (
      <div className={styles.saveProblem}>
        <Notice
          className={styles.notice}
          title={t('file.failed.title')}
          actions={
            <>
              <Button onClick={dismissFileProblem}>{t('copy.later')}</Button>
              <Button appearance="primary" onClick={saveFile}>
                {t('file.save')}
              </Button>
            </>
          }
        >
          {t('file.failed.text')}
        </Notice>
      </div>
    );
  }
  // With a copy of the latest version, nothing would be lost.
  if (isKept || (open && isCopied(open.project))) return null;
  return (
    <div className={styles.saveProblem}>
      <Notice
        className={styles.notice}
        title={t(`save.${saving}.title`)}
        actions={
          <>
            <Button appearance="primary" onClick={saveFile}>
              {t('file.save')}
            </Button>
            {saving === 'no-space' && <ButtonLink to={PATHS.songs}>{t('save.chooseSongs')}</ButtonLink>}
          </>
        }
      >
        {t(`save.${saving}.text`)}
      </Notice>
    </div>
  );
}
