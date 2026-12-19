import { Icon } from '@/design-system/components/icons/Icon/Icon';
import { cx } from '@/shared/text/cx';
import styles from './Chip.module.css';

interface ChipProps {
  label: string;
  /** Names the cross, such as "Remove Slur". */
  remove: string;
  onRemove: () => void;
  /** Makes the label a button too, for something with settings of its own. `open` says what it does. */
  open?: string;
  onOpen?: () => void;
  className?: string;
}

/** Something that has been added, on a dark panel, with a cross to take it away. */
export function Chip({ label, remove, onRemove, open, onOpen, className }: ChipProps) {
  return (
    <span className={cx(styles.chip, className)}>
      {onOpen ? (
        <button type="button" className={styles.label} title={open} onClick={onOpen}>
          {label}
        </button>
      ) : (
        <span className={styles.label}>{label}</span>
      )}
      <button type="button" className={styles.remove} aria-label={remove} onClick={onRemove}>
        <Icon name="close" />
      </button>
    </span>
  );
}
