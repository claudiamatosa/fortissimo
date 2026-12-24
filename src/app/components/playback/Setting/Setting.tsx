import { type ReactNode, useState } from 'react';
import { BottomSheet } from '@/design-system/components/feedback/BottomSheet/BottomSheet';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import { Opener } from '@/design-system/components/navigation/Opener/Opener';
import { useT } from '@/i18n/useT';
import { SMALL_SCREEN, useMediaQuery } from '@/shared/hooks/useMediaQuery';
import { cx } from '@/shared/text/cx';
import styles from './Setting.module.css';

interface SettingProps {
  name: string;
  /** What is chosen now, such as "Adagio, 70". */
  value: string;
  /** On phones, it opens in a sheet from the bottom, with its name above. */
  asSheet?: boolean;
  children: ReactNode;
}

/** A setting on the playback bar. It says what is chosen, and grows upwards into one sheet with the choices. */
export function Setting({ name, value, asSheet, children }: SettingProps) {
  const t = useT();
  const isSmall = useMediaQuery(SMALL_SCREEN);
  const [isOpen, setOpen] = useState(false);
  const button = (
    <>
      <span className={styles.words}>
        <span>{name}</span> <strong>{value}</strong>
      </span>
      <Icon name="up" />
    </>
  );
  if (asSheet && isSmall)
    return (
      <div className={styles.setting}>
        <button
          type="button"
          className={cx(styles.button, styles.opensSheet)}
          aria-label={t('setting.name', { name, value })}
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
        >
          {button}
        </button>
        {isOpen && (
          <BottomSheet title={name} closeLabel={t('more.close')} onClose={() => setOpen(false)}>
            {children}
          </BottomSheet>
        )}
      </div>
    );
  return (
    <Opener
      up
      name={t('setting.name', { name, value })}
      className={styles.setting}
      buttonClass={styles.button}
      sheetClass={styles.sheet}
      button={button}
    >
      {() => children}
    </Opener>
  );
}
