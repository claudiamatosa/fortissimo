import { type ReactNode, type Ref, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { SMALL_SCREEN } from '@/shared/hooks/useMediaQuery';
import { cx } from '@/shared/text/cx';
import styles from './Opener.module.css';

interface OpenerProps {
  /** Names the button and the sheet for screen readers. */
  name: string;
  button: ReactNode;
  buttonClass?: string;
  buttonRef?: Ref<HTMLButtonElement>;
  sheetClass?: string;
  className?: string;
  /** Opens above its button, and as wide, as the settings on the playback bar do. */
  up?: boolean;
  /** On phones, the sheet is in the middle of the window, where a button near the edge would leave it cut off. */
  centred?: boolean;
  /** What opens. `close` is for choices that finish it. */
  children: (close: () => void) => ReactNode;
}

/** Kept clear at the top and the bottom of the window, where pages have bars. In pixels. */
const EDGE = 68;

/**
 * A button that grows into a sheet: the two share one surface, with no gap. The sheet opens above the button where
 * there is no room below.
 */
export function Opener({
  name,
  button,
  buttonClass,
  buttonRef,
  sheetClass,
  className,
  up = false,
  centred = false,
  children,
}: OpenerProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [above, setAbove] = useState(up);
  const [room, setRoom] = useState<number>();
  // How far from the left of the opener the sheet starts, when it is in the middle of the window.
  const [left, setLeft] = useState<number>();
  // That sheet ends where the button does, so the corner between them is square.
  const [isFlush, setFlush] = useState(false);
  const whole = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLFieldSetElement>(null);

  useLayoutEffect(() => {
    if (!open) return;
    const { top, bottom } = whole.current!.getBoundingClientRect();
    const height = sheet.current!.scrollHeight;
    const below = window.innerHeight - bottom - EDGE;
    const isAbove = up || (height > below && top - EDGE > below);
    setAbove(isAbove);
    setRoom(isAbove ? top - EDGE : below);
    const isMiddle = centred && matchMedia(SMALL_SCREEN).matches;
    const { left: start, right: end } = whole.current!.getBoundingClientRect();
    const width = sheet.current!.offsetWidth;
    // In the middle, then moved as little as it takes to cover the button, so the two still join.
    let from = (document.documentElement.clientWidth - width) / 2;
    from += Math.max(0, end - (from + width));
    from = Math.min(from, start);
    setLeft(isMiddle ? from - start : undefined);
    setFlush(isMiddle && Math.abs(from + width - end) < 1);
  }, [open, up, centred]);

  useEffect(() => {
    if (!open) return;
    const pressed = (event: PointerEvent) => {
      if (!whole.current!.contains(event.target as Node)) setOpen(false);
    };
    // On the whole page, because Safari gives a pressed button no focus, and first, so that nothing else closes too.
    const escaped = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      setOpen(false);
      whole.current!.querySelector('button')!.focus();
    };
    document.addEventListener('pointerdown', pressed);
    document.addEventListener('keydown', escaped, true);
    return () => {
      document.removeEventListener('pointerdown', pressed);
      document.removeEventListener('keydown', escaped, true);
    };
  }, [open]);

  return (
    <div
      ref={whole}
      className={cx(
        styles.opener,
        up && styles.up,
        open && styles.open,
        above && styles.above,
        left !== undefined && styles.middle,
        isFlush && styles.flush,
        className,
      )}
    >
      <button
        ref={buttonRef}
        type="button"
        className={cx(styles.button, buttonClass)}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={typeof button === 'string' ? undefined : name}
        onClick={() => setOpen(!open)}
      >
        {button}
      </button>
      {open && (
        <fieldset
          ref={sheet}
          id={id}
          className={cx(styles.sheet, sheetClass)}
          style={{ maxHeight: room, left }}
          aria-label={name}
        >
          {children(() => setOpen(false))}
        </fieldset>
      )}
    </div>
  );
}
