import { NavLink } from 'react-router';
import { MODES } from '@/app/routing/modes';
import { songPath } from '@/app/routing/paths';
import { useT } from '@/i18n/useT';
import styles from './ModeTabs.module.css';

/** The ways to work on the same song. */
export function ModeTabs({ songId }: { songId: string }) {
  const t = useT();
  return (
    <nav className={styles.modes} aria-label={t('mode.title')}>
      {MODES.map(({ page, label }) => (
        <NavLink key={page} to={songPath(songId, page)}>
          {t(label)}
        </NavLink>
      ))}
    </nav>
  );
}
