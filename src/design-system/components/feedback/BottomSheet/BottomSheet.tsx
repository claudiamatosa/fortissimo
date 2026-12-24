import { type ReactNode, type Ref, useId, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import { cx } from '@/shared/text/cx';
import styles from './BottomSheet.module.css';

interface BottomSheetProps {
  title: string;
  /** Names the button that closes it. */
  closeLabel: string;
  onClose: () => void;
  /** Goes back to what opened this part of the sheet. */
  back?: { label: string; onClick: () => void };
  /** Nearly as high as the window, whatever it holds, so that it doesn't jump from one part to another. */
  tall?: boolean;
  /** For closing it from outside, which gives the focus back to the button that opened it. */
  ref?: Ref<HTMLDialogElement>;
  children: ReactNode;
}

/** A sheet from the bottom of a phone, over the page. It is open for as long as it is there. */
export function BottomSheet({ title, closeLabel, onClose, back, tall, ref, children }: BottomSheetProps) {
  const id = useId();
  const sheet = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(title);
  useImperativeHandle(ref, () => sheet.current!);
  useLayoutEffect(() => {
    const dialog = sheet.current!;
    if (!dialog.open) dialog.showModal();
  }, []);
  // What was pressed is gone, so the name of what opened is next for the keyboard and screen readers.
  useLayoutEffect(() => {
    if (shown.current !== title) heading.current!.focus();
    shown.current = title;
  }, [title]);
  const close = () => sheet.current!.close();
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: pressing outside is a shortcut; the keyboard has Escape and the button.
    <dialog
      ref={sheet}
      className={cx(styles.sheet, tall && styles.tall)}
      // As the page, also when it opens from a bar.
      data-colours="page"
      aria-labelledby={id}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === sheet.current) close();
      }}
    >
      <div className={styles.content}>
        <header>
          {back && (
            <button type="button" aria-label={back.label} onClick={back.onClick}>
              <Icon name="left" />
            </button>
          )}
          <h2 ref={heading} id={id} tabIndex={-1}>
            {title}
          </h2>
          <button type="button" aria-label={closeLabel} onClick={close}>
            <Icon name="close" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
