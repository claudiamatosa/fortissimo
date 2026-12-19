import { Link } from 'react-router';
import { PATHS } from '@/app/routing/paths';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import { useT } from '@/i18n/useT';
import styles from './BackToSongs.module.css';

/** The way back to the list, before the name of what is open. */
export function BackToSongs() {
  const t = useT();
  return (
    <Link className={styles.back} to={PATHS.songs} aria-label={t('songs.title')}>
      <Icon name="left" />
    </Link>
  );
}
