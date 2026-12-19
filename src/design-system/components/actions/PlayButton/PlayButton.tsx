import type { ButtonHTMLAttributes } from 'react';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import { cx } from '@/shared/text/cx';
import styles from './PlayButton.module.css';

interface PlayButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'className' | 'type'> {
  /** Where it sits, as named in Figma. */
  surface: 'score' | 'backing';
  playing: boolean;
  /** The beat being counted before the music starts. Shown in place of the icon. */
  count?: number;
  /** What pressing it does now, such as "Pause". */
  'aria-label': string;
}

export function PlayButton({ surface, playing, count, ...rest }: PlayButtonProps) {
  return (
    <button type="button" className={cx(styles.playButton, surface === 'backing' && styles.backing)} {...rest}>
      {count === undefined ? (
        <Icon name={playing ? 'pause' : 'play'} />
      ) : (
        <span className={styles.count} data-count>
          {count}
        </span>
      )}
    </button>
  );
}
