import { type ReactNode, useId } from 'react';
import { cx } from '@/shared/text/cx';
import styles from './SidePage.module.css';

/** The dark panel beside the sheet of music while a song is being added. */
export function SidePage({ title, className, children }: { title: string; className?: string; children: ReactNode }) {
  const id = useId();
  return (
    <aside className={cx(styles.side, className)} aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {children}
    </aside>
  );
}
