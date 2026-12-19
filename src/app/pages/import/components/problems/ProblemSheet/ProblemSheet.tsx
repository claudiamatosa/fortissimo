import type { ReactNode } from 'react';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import shared from '@/design-system/shared.module.css';
import { cx } from '@/shared/text/cx';
import styles from './ProblemSheet.module.css';

interface ProblemSheetProps {
  title: string;
  children: ReactNode;
  /** What to do next. */
  actions: ReactNode;
}

/** What went wrong and what to do next, where the music would be. */
export function ProblemSheet({ title, children, actions }: ProblemSheetProps) {
  return (
    <div className={styles.problem} role="alert">
      <Icon name="error" className={styles.icon} />
      <h2>{title}</h2>
      <p>{children}</p>
      <div className={cx(shared.actions, styles.actions)}>{actions}</div>
    </div>
  );
}
