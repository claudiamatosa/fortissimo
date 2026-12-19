import { type ReactNode, useState } from 'react';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import { cx } from '@/shared/text/cx';
import styles from './SidePanel.module.css';

interface SidePanelProps {
  title: string;
  /** In place of the title while it is open, such as what is selected. Has an h2. */
  heading?: ReactNode;
  /** Which side of the music it is on, as it collapses towards the edge of the window. */
  side?: 'left' | 'right';
  /** What the button does, such as "Collapse Playing help". */
  collapse: string;
  expand: string;
  /** Starts as a tab, where there is little room. */
  startsCollapsed?: boolean;
  /** For a page that decides which of two panels is open. Otherwise the panel keeps this itself. */
  open?: boolean;
  onOpen?: (open: boolean) => void;
  /** Can't be used for now, such as while something else writes the music. */
  inert?: boolean;
  /** A name for a walkthrough to find the panel by. */
  'data-walkthrough'?: string;
  children: ReactNode;
}

/** A panel beside the music. It scrolls by itself, and collapses to a tab to leave room. */
export function SidePanel({
  title,
  heading,
  side = 'right',
  collapse,
  expand,
  startsCollapsed = false,
  open,
  onOpen,
  inert,
  'data-walkthrough': walkthroughName,
  children,
}: SidePanelProps) {
  const [isCollapsed, setCollapsed] = useState(startsCollapsed);
  const collapsed = open === undefined ? isCollapsed : !open;
  return (
    <aside
      className={cx(styles.panel, side === 'left' && styles.left, collapsed && styles.collapsed)}
      aria-label={title}
      inert={inert}
      data-walkthrough={walkthroughName}
    >
      <header>
        {heading && !collapsed ? heading : <h2>{title}</h2>}
        <button
          type="button"
          aria-label={collapsed ? expand : collapse}
          aria-expanded={!collapsed}
          onClick={() => {
            setCollapsed(!collapsed);
            onOpen?.(collapsed);
          }}
        >
          <Icon name={collapsed === (side === 'right') ? 'left' : 'right'} />
        </button>
      </header>
      {!collapsed && <div className={styles.content}>{children}</div>}
    </aside>
  );
}
