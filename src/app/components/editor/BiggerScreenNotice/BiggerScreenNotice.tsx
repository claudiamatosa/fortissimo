import { songPath } from '@/app/routing/paths';
import { Button } from '@/design-system/components/actions/Button/Button';
import { ButtonLink } from '@/design-system/components/actions/ButtonLink/ButtonLink';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import { useT } from '@/i18n/useT';
import { useOpenProject, useProjectStore } from '@/logic/project/projectStore';
import styles from './BiggerScreenNotice.module.css';

/** In place of the editor on phones. */
export function BiggerScreenNotice({ title }: { title?: string }) {
  const t = useT();
  const { saveFile } = useProjectStore();
  const { project } = useOpenProject();
  return (
    <section className={styles.biggerScreen}>
      <Icon name="bigger-screen" className={styles.icon} />
      <h2>{title ?? t('edit.small.title')}</h2>
      <p>{t('edit.small.text')}</p>
      <Button appearance="primary" onClick={saveFile}>
        {t('edit.small.save')}
      </Button>
      <ButtonLink to={songPath(project.id, 'practice')}>{t('edit.small.back')}</ButtonLink>
    </section>
  );
}
