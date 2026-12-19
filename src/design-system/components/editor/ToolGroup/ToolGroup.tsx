import type { ReactNode } from 'react';
import { cx } from '@/shared/text/cx';
import styles from './ToolGroup.module.css';

const COLUMNS = { 2: styles.columns2, 3: styles.columns3, 5: styles.columns5 };

interface ToolGroupProps {
  label: string;
  /** How many tools are side by side, out of the five that fit. A group of three and one of two share a row. */
  columns?: keyof typeof COLUMNS;
  children: ReactNode;
}

/** Editor tools under a heading, on a dark panel. Groups go inside an element with the shared `toolGroups` class. */
export function ToolGroup({ label, columns = 5, children }: ToolGroupProps) {
  return (
    <fieldset className={cx(styles.toolGroup, COLUMNS[columns])}>
      <legend>{label}</legend>
      <div className={styles.tools}>{children}</div>
    </fieldset>
  );
}
