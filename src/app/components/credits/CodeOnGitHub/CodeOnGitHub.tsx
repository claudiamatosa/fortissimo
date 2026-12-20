import { REPOSITORY } from '@/app/helpers/repository';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import { useT } from '@/i18n/useT';
import styles from './CodeOnGitHub.module.css';

/** The GitHub mark after the gear, on the bar at the bottom of every page: opens the code of fortissimo in a new tab, so
 * that nothing in progress is lost. Hidden on the narrowest phones, where Settings has the same link. */
export function CodeOnGitHub() {
  const t = useT();
  return (
    <a
      className={styles.link}
      href={REPOSITORY}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${t('credits.github')} (${t('credits.newTab')})`}
    >
      <Icon name="github" />
    </a>
  );
}
