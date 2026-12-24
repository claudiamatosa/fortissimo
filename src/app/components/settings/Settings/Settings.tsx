import { useId } from 'react';
import { ToolCredits } from '@/app/components/credits/ToolCredits/ToolCredits';
import { AppUpdates } from '@/app/components/settings/AppUpdates/AppUpdates';
import { AudioTools } from '@/app/components/settings/AudioTools/AudioTools';
import { InstallApp } from '@/app/components/settings/InstallApp/InstallApp';
import { ServerSetting } from '@/app/components/settings/ServerSetting/ServerSetting';
import { SongsStorage } from '@/app/components/settings/SongsStorage/SongsStorage';
import { type Colours, useColours } from '@/app/hooks/useColours';
import { useShortcutSetting } from '@/app/hooks/useShortcuts';
import { Choice } from '@/design-system/components/forms/Choice/Choice';
import { Switch } from '@/design-system/components/forms/Switch/Switch';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import { Opener } from '@/design-system/components/navigation/Opener/Opener';
import { useT } from '@/i18n/useT';
import styles from './Settings.module.css';

/**
 * The gear on the bar at the bottom of every page: colours, shortcuts, the space that songs and tools take, where scores
 * are made, updates and what the app is made with. On phones it opens in the middle of the screen.
 */
export function Settings() {
  const t = useT();
  const id = useId();
  const [shortcuts, setShortcuts] = useShortcutSetting();
  const [colours, setColours] = useColours();
  return (
    <Opener
      name={t('settings.title')}
      button={<Icon name="settings" />}
      centred
      className={styles.settings}
      buttonClass={styles.button}
      sheetClass={styles.sheet}
    >
      {() => (
        <>
          <section>
            <h2>{t('colours.title')}</h2>
            <Choice
              label={t('colours.title')}
              options={[
                { value: 'auto' as Colours, label: t('colours.auto') },
                { value: 'light' as Colours, label: t('colours.light') },
                { value: 'dark' as Colours, label: t('colours.dark') },
              ]}
              value={colours}
              onChange={setColours}
            />
          </section>
          <section className={styles.shortcuts}>
            <h2 id={id}>{t('shortcuts.setting')}</h2>
            <Switch on={shortcuts} labelledBy={id} onChange={setShortcuts} />
            <p>{t('shortcuts.hint')}</p>
          </section>
          <SongsStorage />
          <ServerSetting />
          <AudioTools />
          <InstallApp />
          <AppUpdates />
          <ToolCredits />
        </>
      )}
    </Opener>
  );
}
