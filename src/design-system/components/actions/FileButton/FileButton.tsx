import { type ReactNode, useId } from 'react';
import { type ButtonLook, buttonClass } from '@/design-system/components/actions/Button/buttonLook';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import { typesToOffer } from '@/shared/dom/fileChooser';
import styles from './FileButton.module.css';

type FileButtonProps = ButtonLook & {
  /** Lets another label open the same file window. */
  id?: string;
  accept: string;
  onFile: (file: File) => void;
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
  capture,
  children,
}: FileButtonProps) {
  const ownId = useId();
  const id = givenId ?? ownId;
  return (
    <span className={styles.fileButton}>
      <input
        id={id}
        type="file"
        accept={typesToOffer(accept)}
        capture={capture ? 'environment' : undefined}
        multiple={Boolean(onFiles)}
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
