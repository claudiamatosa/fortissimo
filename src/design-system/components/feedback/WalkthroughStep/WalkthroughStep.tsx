import { type ReactNode, useId, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import { cx } from '@/shared/text/cx';
import { type Box, placeCard, ringAround } from './place';
import styles from './WalkthroughStep.module.css';

interface WalkthroughStepProps {
  /** Above the title, such as "Practice · 1 of 5". */
  counter?: string;
  title: string;
  /** What this part of the page is for. */
  children?: ReactNode;
  /** Below the text, such as a list to choose from. */
  details?: ReactNode;
  /** The buttons, such as "Back" and "Next". */
  actions?: ReactNode;
  /** Names the cross. Without it there is none, as on the card before the first stop. */
  close?: string;
  /** From the cross or Escape. */
  onClose: () => void;
  /** The part of the page it is about, which gets a ring. Without it the card is in the middle of a shaded page. */
  target?: Box;
}

const windowSize = () => ({ width: window.innerWidth, height: window.innerHeight });

/** One stop of a walkthrough: a card beside the part of the page it explains. The page behind can't be used meanwhile. */
export function WalkthroughStep({
  counter,
  title,
  children,
  details,
  actions,
  close,
  onClose,
  target,
}: WalkthroughStepProps) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const actionsRow = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ top: number; left: number }>();
  const { top, left, width, height } = target ?? {};
  useLayoutEffect(() => {
    // Open before it is measured: a closed dialog has no size.
    if (!dialog.current!.open) {
      dialog.current!.showModal();
      // On the way forward, so that Enter goes through the walkthrough. A card without buttons keeps the focus it was given.
      actionsRow.current?.querySelector<HTMLButtonElement>('button:last-of-type')?.focus();
    }
    const settle = () => {
      const size = card.current!.getBoundingClientRect();
      const about = top === undefined ? undefined : { top, left: left!, width: width!, height: height! };
      setPlace(placeCard(about, size, windowSize()));
    };
    settle();
    window.addEventListener('resize', settle);
    return () => window.removeEventListener('resize', settle);
  }, [top, left, width, height]);
  return (
    <dialog
      ref={dialog}
      className={cx(styles.step, !target && styles.shaded)}
      data-colours="page"
      aria-labelledby={`${id}-title`}
      aria-describedby={children ? `${id}-text` : undefined}
      onCancel={onClose}
    >
      {target && (
        <div className={styles.ring} style={ringAround(target, windowSize())} data-testid="walkthrough-ring" />
      )}
      <div
        ref={card}
        className={cx(styles.card, !counter && styles.wide)}
        // Out of sight until it has been measured, so that it never jumps.
        style={place ?? { visibility: 'hidden' }}
      >
        {counter && <p className={styles.counter}>{counter}</p>}
        <h2 id={`${id}-title`}>{title}</h2>
        {close && (
          <button type="button" className={styles.close} aria-label={close} onClick={onClose}>
            <Icon name="close" />
          </button>
        )}
        {children && (
          <p id={`${id}-text`} className={styles.text}>
            {children}
          </p>
        )}
        {details}
        {actions && (
          <div ref={actionsRow} className={styles.actions}>
            {actions}
          </div>
        )}
      </div>
    </dialog>
  );
}
