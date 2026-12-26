import type { KeyboardEventHandler, ReactNode } from 'react';
import { OriginalLink } from '@/app/components/score/OriginalLink/OriginalLink';
import { WholeText } from '@/design-system/components/feedback/WholeText/WholeText';
import { cx } from '@/shared/text/cx';
import styles from './ScoreSheet.module.css';

interface ScoreSheetProps {
  label: string;
  title: string;
  /** Before the title, such as the level. */
  start?: ReactNode;
  /** After it, such as the size of the notes. */
  end?: ReactNode;
  /** The page the music came from, opened from the top right. */
  link?: string;
  /** Only the music, to fill the screen. */
  full?: boolean;
  /** The pencil is on, so its tools need the heading even where there is little room. */
  writing?: boolean;
  /** Below the music, where it never moves the notes. */
  footer?: ReactNode;
  /** Names the part that scrolls, where the keyboard needs to reach it. */
  scroll?: string;
  onKeyDown?: KeyboardEventHandler;
  children: ReactNode;
}

/** A sheet of music that scrolls under its heading. */
export function ScoreSheet({
  label,
  title,
  start,
  end,
  link,
  full,
  writing,
  footer,
  scroll,
  onKeyDown,
  children,
}: ScoreSheetProps) {
  return (
    <section className={cx(styles.sheet, full && styles.full, writing && styles.writing)} aria-label={label}>
      {!full && (
        <header>
          <div>{start}</div>
          <h2 className={styles.title} translate="no">
            <WholeText text={title} />
          </h2>
          <div>
            {link && <OriginalLink link={link} />}
            {end}
          </div>
        </header>
      )}
      {scroll ? (
        // biome-ignore lint/a11y/noNoninteractiveElementInteractions: the arrow keys choose notes, as pressing them does.
        <section
          className={styles.viewport}
          data-score-viewport
          // biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard needs to reach an area that scrolls.
          tabIndex={0}
          aria-label={scroll}
          onKeyDown={onKeyDown}
        >
          {children}
        </section>
      ) : (
        <div className={styles.viewport} data-score-viewport>
          {children}
        </div>
      )}
      {footer}
    </section>
  );
}
