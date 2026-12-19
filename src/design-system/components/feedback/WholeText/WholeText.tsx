import { useEffect, useRef, useState } from 'react';
import { cx } from '@/shared/text/cx';
import styles from './WholeText.module.css';

/** Whether there is more of the words than the room shows. */
const isCut = (text: HTMLElement | null) =>
  Boolean(text && (text.scrollWidth > text.clientWidth || text.scrollHeight > text.clientHeight));

/** Words cut short with an ellipsis where there is no room, after one line or more. When they are cut, all of them show
 * below on hover, and on a click or a tap, until the pointer leaves, a tap elsewhere or Escape. The words below are only
 * for the eyes: whatever holds them gives screen readers all of them, as with an `aria-label`. */
export function WholeText({ text, lines = 1, className }: { text: string; lines?: 1 | 2; className?: string }) {
  const [whole, setWhole] = useState(false);
  const holder = useRef<HTMLSpanElement>(null);
  const words = useRef<HTMLSpanElement>(null);
  const byMouse = useRef(false);

  useEffect(() => {
    if (!whole) return;
    const hide = (event: PointerEvent) => {
      if (!(event.target instanceof Node && holder.current?.contains(event.target))) setWhole(false);
    };
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setWhole(false);
    };
    document.addEventListener('pointerdown', hide);
    document.addEventListener('keydown', onEscape);
    return () => {
      document.removeEventListener('pointerdown', hide);
      document.removeEventListener('keydown', onEscape);
    };
  }, [whole]);

  return (
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: only shows the same words again, which screen readers already have
    // biome-ignore lint/a11y/useKeyWithClickEvents: the same, and Escape hides them
    // biome-ignore lint/a11y/noStaticElementInteractions: the same
    <span
      ref={holder}
      className={cx(styles.holder, className)}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') setWhole(isCut(words.current));
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse') setWhole(false);
      }}
      onPointerDown={(event) => {
        byMouse.current = event.pointerType === 'mouse';
      }}
      // A click keeps them for a mouse, which shows them already, and a tap shows or hides them.
      onClick={() => setWhole((shown) => (byMouse.current || !shown) && isCut(words.current))}
    >
      <span ref={words} className={cx(styles.words, lines === 2 && styles.two)}>
        {text}
      </span>
      {whole && (
        <span className={styles.whole} aria-hidden="true" data-testid="whole-text">
          {text}
        </span>
      )}
    </span>
  );
}
