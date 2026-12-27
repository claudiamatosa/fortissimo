import type { ReactNode } from 'react';
import { useWindowTitle } from '@/app/hooks/useWindowTitle';
import { FullScreenBar } from '@/app/pages/practice/components/layout/FullScreenBar/FullScreenBar';
import { useT } from '@/i18n/useT';
import { useOpenProject } from '@/logic/project/projectStore';
import { useWakeLock } from '@/shared/hooks/useWakeLock';
import styles from './FullScreenScore.module.css';

interface FullScreenScoreProps {
  onClose: () => void;
  /** Stays at the bottom. */
  bar: ReactNode;
  children: ReactNode;
}

/** Takes the place of the practice page to play along with, such as from a music stand. */
export function FullScreenScore({ onClose, bar, children }: FullScreenScoreProps) {
  const t = useT();
  const { title } = useOpenProject().project;
  useWindowTitle(t('practice.title', { title }));
  useWakeLock();
  return (
    <div className={styles.screen}>
      <FullScreenBar title={title} onClose={onClose} />
      <main className={styles.main}>
        {children}
        {bar}
      </main>
    </div>
  );
}
