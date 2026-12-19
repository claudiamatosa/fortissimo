import { useT } from '@/i18n/useT';
import { cx } from '@/shared/text/cx';
import styles from './ViolinName.module.css';

interface ViolinNameProps {
  name: string;
  /** What is written goes to the open one. */
  open: boolean;
  muted: boolean;
  onOpen: () => void;
  onMute: () => void;
}

/** Beside the staff of each violin: opens it and mutes it. */
export function ViolinName({ name, open, muted, onOpen, onMute }: ViolinNameProps) {
  const t = useT();
  return (
    <div className={styles.violin}>
      <button type="button" className={cx(styles.name, open && styles.open)} aria-pressed={open} onClick={onOpen}>
        {name}
      </button>
      <button
        type="button"
        className={cx(styles.mute, muted && styles.muted)}
        aria-pressed={muted}
        aria-label={t('violins.muteLabel', { name })}
        onClick={onMute}
      >
        {t('violins.mute')}
      </button>
    </div>
  );
}
