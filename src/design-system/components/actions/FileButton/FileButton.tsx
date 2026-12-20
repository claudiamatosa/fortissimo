import { type ReactNode, useId, useRef } from 'react';
import { type ButtonLook, buttonClass } from '@/design-system/components/actions/Button/buttonLook';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import { typesToOffer } from '@/shared/dom/fileChooser';
import styles from './FileButton.module.css';

type OpenPicker = (options: { types: { accept: Record<string, string[]> }[] }) => Promise<FileSystemFileHandle[]>;
// Only in Chrome and Edge so far, so TypeScript doesn't know it.
const openPicker = () => (globalThis as { showOpenFilePicker?: OpenPicker }).showOpenFilePicker;

type FileButtonProps = ButtonLook & {
  /** Lets another label open the same file window. */
  id?: string;
  accept: string;
  /** `link` comes only with `linked`, and only in browsers that can write to a chosen file again. */
  onFile: (file: File, link?: FileSystemFileHandle) => void;
  /** Asks for a link to the chosen file as well. For one file, and an `accept` made of endings only. */
  linked?: boolean;
  /** Lets several files be chosen at once; then they all go here, and onFile isn't called. */
  onFiles?: (files: File[]) => void;
  /** Opens the camera at the back, on devices that have one. */
  capture?: boolean;
  children: ReactNode;
};

/** A file input that looks like a button. */
export function FileButton({
  id: givenId,
  appearance,
  size,
  icon,
  className,
  accept,
  onFile,
  onFiles,
  linked,
  capture,
  children,
}: FileButtonProps) {
  const ownId = useId();
  const id = givenId ?? ownId;
  // Set once asking for a link has failed: from then on a press opens the usual file window.
  const unlinked = useRef(false);
  return (
    <span className={styles.fileButton}>
      <input
        id={id}
        type="file"
        accept={typesToOffer(accept)}
        capture={capture ? 'environment' : undefined}
        multiple={Boolean(onFiles)}
        onClick={(event) => {
          const pick = linked && !unlinked.current ? openPicker() : undefined;
          if (!pick) return;
          event.preventDefault();
          const input = event.currentTarget;
          const usualWindow = (error: unknown) => {
            if (error instanceof DOMException && error.name === 'AbortError') return;
            // The usual file window still works; the file just comes without a link.
            unlinked.current = true;
            try {
              input.showPicker?.();
            } catch {
              // Browsers open it only straight after a press, and by now that can be too long ago. The next press does.
            }
          };
          pick({ types: [{ accept: { 'application/octet-stream': accept.split(',') } }] })
            .then(async ([link]) => [await link.getFile(), link] as const)
            // Only choosing and reading the file are covered: what goes wrong after it is handed over isn't caught here.
            .then(([file, link]) => onFile(file, link), usualWindow);
        }}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          // Clearing lets the same file be chosen again after an error.
          event.target.value = '';
          if (!files.length) return;
          if (onFiles) onFiles(files);
          else onFile(files[0]);
        }}
      />
      <label htmlFor={id} className={buttonClass({ appearance, size, className })}>
        {icon && <Icon name={icon} />}
        {children}
      </label>
    </span>
  );
}
