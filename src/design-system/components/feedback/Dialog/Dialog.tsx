import { type ReactNode, useEffect, useId, useRef } from 'react';
import { Button } from '@/design-system/components/actions/Button/Button';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import shared from '@/design-system/shared.module.css';
import { cx } from '@/shared/text/cx';
import styles from './Dialog.module.css';

interface DialogProps {
  title: string;
  /** Why it asks. Leave it out for one that only shows something. */
  children?: ReactNode;
  /** What confirming and cancelling do, such as "Delete song" and "Keep song". */
  confirm?: string;
  cancel?: string;
  /** For what can't be undone. */
  danger?: boolean;
  onConfirm?: () => void;
  onCancel: () => void;
  /** In place of the two buttons, where one of them is something else, such as a file button. */
  actions?: ReactNode;
  /** Shows a cross with this name in place of the buttons at the end, for a dialog that asks nothing. */
  close?: string;
  /** Below the text, such as a list to choose from. */
  details?: ReactNode;
}

/** Asks before doing something. Show it to open it. Escape and a click outside cancel. */
export function Dialog({
  title,
  children,
  confirm,
  cancel,
  danger,
  onConfirm,
  onCancel,
  actions,
  details,
  close,
}: DialogProps) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    // The dialog goes with the component, so the keyboard would be left on the page itself.
    const before = document.activeElement;
    element.showModal();
    return () => {
      if (element.open) element.close();
      if (before instanceof HTMLElement && before.isConnected) before.focus();
    };
  }, []);
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: clicking outside is a shortcut; the keyboard has Escape and the button.
    <dialog
      ref={dialog}
      className={cx(styles.dialog, close && styles.wide)}
      data-colours="page"
      aria-labelledby={`${id}-title`}
      aria-describedby={children ? `${id}-text` : undefined}
      onCancel={onCancel}
      onClick={(event) => {
        if (event.target === dialog.current) onCancel();
      }}
    >
      <div className={styles.content}>
        <h2 id={`${id}-title`}>{title}</h2>
        {close && (
          <button type="button" className={styles.close} aria-label={close} onClick={onCancel}>
            <Icon name="close" />
          </button>
        )}
        {children && <p id={`${id}-text`}>{children}</p>}
        {details}
        {!close && (
          <div className={cx(shared.actions, styles.actions)}>
            {actions ?? (
              <>
                <Button onClick={onCancel}>{cancel}</Button>
                <Button appearance={danger ? 'danger' : 'primary'} onClick={onConfirm}>
                  {confirm}
                </Button>
              </>
            )}
          </div>
        )}
      </div>
    </dialog>
  );
}
