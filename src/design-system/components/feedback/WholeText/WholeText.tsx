import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import { cx } from '@/shared/text/cx';
import styles from './WholeText.module.css';

/** How far the words below stay from the edge of the window, in pixels. */
const EDGE = 16;

/**
 * Words on one line, cut short with an ellipsis where there is no room. Then they are a button with an arrow, and all of
 * them show below: on hover, and on a click, a tap or Enter, until the pointer leaves, the next tap, a tap elsewhere or
 * Escape. The words below are only for the eyes, as screen readers get all of them from the button.
 */
export function WholeText({ text, className }: { text: string; className?: string }) {
  const [isCut, setCut] = useState(false);
  const [whole, setWhole] = useState(false);
  const holder = useRef<HTMLSpanElement>(null);
  const words = useRef<HTMLSpanElement>(null);
  const byMouse = useRef(false);
  const shows = isCut && whole;

  // biome-ignore lint/correctness/useExhaustiveDependencies: other words need more or less room.
  useLayoutEffect(() => {
    const measure = () => {
      // Against all the room there is, as the arrow takes some of it from words that would fit without it.
      if (words.current && holder.current) setCut(words.current.scrollWidth > holder.current.clientWidth);
    };
    measure();
    // The letters of the app are wider or narrower than those shown until they have loaded.
    void document.fonts?.ready.then(measure);
    const observer = new ResizeObserver(measure);
    observer.observe(holder.current!);
    document.fonts?.addEventListener('loadingdone', measure);
    return () => {
      observer.disconnect();
      document.fonts?.removeEventListener('loadingdone', measure);
    };
  }, [text]);

  useEffect(() => {
    if (!shows) return;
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
  }, [shows]);

  // Beside the end of the words above, it could go over the edge of the window.
  const keepInside = (box: HTMLSpanElement | null) => {
    if (!box) return;
    const over = box.getBoundingClientRect().right + EDGE - document.documentElement.clientWidth;
    if (over > 0) box.style.translate = `${-over}px`;
  };

  const line = (
    <span ref={words} className={styles.words}>
      {text}
    </span>
  );
  return (
    <span
      ref={holder}
      className={cx(styles.holder, className)}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') setWhole(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse') setWhole(false);
      }}
      onPointerDown={(event) => {
        byMouse.current = event.pointerType === 'mouse';
      }}
    >
      {isCut ? (
        <button
          type="button"
          className={styles.button}
          aria-expanded={whole}
          // A click keeps them for a mouse, which shows them already. A tap or a key shows or hides them.
          onClick={(event) => {
            const isMouse = byMouse.current && event.detail > 0;
            setWhole((shown) => isMouse || !shown);
          }}
        >
          {line}
          <Icon name="down" className={styles.arrow} />
        </button>
      ) : (
        line
      )}
      {shows && (
        <span ref={keepInside} className={styles.whole} aria-hidden="true" data-testid="whole-text">
          {text}
        </span>
      )}
    </span>
  );
}
