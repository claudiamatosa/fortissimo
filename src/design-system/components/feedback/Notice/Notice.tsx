import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/design-system/components/icons/Icon/Icon';
import shared from '@/design-system/shared.module.css';
import { cx } from '@/shared/text/cx';
import styles from './Notice.module.css';

interface NoticeProps {
  /** A reminder can wait. A problem can't, so it is read out at once. */
  kind?: 'problem' | 'reminder';
  title: string;
  /** In place of the one that goes with the kind. */
  icon?: IconName;
  className?: string;
  children: ReactNode;
  actions?: ReactNode;
}

/** Says what went wrong or is worth doing, then offers the next thing to do. A reminder is dark in both themes, so that it stands out from the page. */
export function Notice({ kind = 'problem', title, icon, className, children, actions }: NoticeProps) {
  return (
    <div
      className={cx(styles.notice, kind === 'problem' ? styles.problem : styles.reminder, className)}
      role={kind === 'problem' ? 'alert' : 'status'}
      data-colours={kind === 'reminder' ? 'dark' : undefined}
    >
      <Icon name={icon ?? (kind === 'problem' ? 'error' : 'download')} className={styles.icon} />
      <h2>{title}</h2>
      <p>{children}</p>
      {actions && <div className={shared.actions}>{actions}</div>}
    </div>
  );
}
