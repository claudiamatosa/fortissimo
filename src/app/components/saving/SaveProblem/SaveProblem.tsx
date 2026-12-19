import { PATHS } from '@/app/routing/paths';
import { isCopied } from '@/core/project/copy';
import { useProjectStore } from '@/core/project/projectStore';
import { Button } from '@/design-system/components/actions/Button/Button';
import { ButtonLink } from '@/design-system/components/actions/ButtonLink/ButtonLink';
import { Notice } from '@/design-system/components/feedback/Notice/Notice';
import { useT } from '@/i18n/useT';
import styles from './SaveProblem.module.css';

/** Appears when the browser could not keep the latest changes. */
export function SaveProblem() {
  const t = useT();
  const { saving, saveFile, open } = useProjectStore();
  // With a copy of the latest version, nothing would be lost.
  if ((saving !== 'no-space' && saving !== 'blocked') || (open && isCopied(open.project))) return null;
  return (
    <div className={styles.saveProblem}>
      <Notice
        className={styles.notice}
        title={t(`save.${saving}.title`)}
        actions={
          <>
            <Button appearance="primary" onClick={saveFile}>
              {t('file.copy')}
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
