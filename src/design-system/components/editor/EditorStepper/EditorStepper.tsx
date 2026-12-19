import { EditorTool } from '@/design-system/components/editor/EditorTool/EditorTool';
import type { IconName } from '@/design-system/components/icons/Icon/Icon';
import { cx } from '@/shared/text/cx';
import styles from './EditorStepper.module.css';

interface Step {
  icon: IconName;
  label: string;
  disabled?: boolean;
  onClick: () => void;
}

interface EditorStepperProps {
  label: string;
  value: string;
  less: Step;
  more: Step;
  /** Puts the label above, for long labels and values. */
  stacked?: boolean;
  /** What it is on, as named in Figma. */
  surface?: 'paper' | 'dark';
}

/** A value with a button to either side of it. */
export function EditorStepper({ label, value, less, more, stacked, surface = 'paper' }: EditorStepperProps) {
  return (
    <div className={cx(styles.editorStepper, stacked && styles.stacked, surface === 'dark' && styles.dark)}>
      <span>{label}</span>
      <div className={styles.control}>
        <EditorTool surface={surface} {...less} />
        <strong>{value}</strong>
        <EditorTool surface={surface} {...more} />
      </div>
    </div>
  );
}
