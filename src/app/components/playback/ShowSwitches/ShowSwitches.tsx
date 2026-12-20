import { useId } from 'react';
import { USUAL_FINGERS } from '@/app/helpers/shownHelp';
import { useMusicText } from '@/app/hooks/useMusicText';
import { useOpenProject, useProjectStore } from '@/core/project/projectStore';
import { Choice } from '@/design-system/components/forms/Choice/Choice';
import { SwitchList } from '@/design-system/components/forms/SwitchList/SwitchList';
import { useT } from '@/i18n/useT';
import { cx } from '@/shared/text/cx';
import styles from './ShowSwitches.module.css';

interface ShowSwitchesProps {
  /** Whether the music scrolls along with playback. Practice only, so the editor leaves it out. */
  follow?: boolean;
  onFollow?: (on: boolean) => void;
  surface?: 'paper' | 'dark';
  /** Offers the Music as text switch. Practice only. */
  musicText?: boolean;
}

/** What is shown on the music: finger numbers, only where the string isn't the usual one or on every note, as when
 * printing, then pencil marks and the beat. In Practice, also the music as text, which is kept for every song. */
export function ShowSwitches({ follow, onFollow, surface, musicText }: ShowSwitchesProps) {
  const t = useT();
  const [isText, setText] = useMusicText();
  const hint = useId();
  const { changeSettings } = useProjectStore();
  const { beatMarker = true, fingers = USUAL_FINGERS, pencil = true } = useOpenProject().project.settings;
  return (
    <>
      <SwitchList
        surface={surface}
        switches={[
          {
            name: t('help.fingers'),
            on: fingers !== false,
            // Turned on again, they are where they are at first.
            onChange: (on) => changeSettings({ fingers: on && USUAL_FINGERS }),
          },
        ]}
      />
      {fingers !== false && (
        <div className={cx(styles.which, surface === 'dark' && styles.dark)}>
          <Choice
            layout="menu"
            surface={surface}
            label={t('fingers.which')}
            options={[
              { value: 'unusual', label: t('fingers.unusual') },
              { value: 'all', label: t('fingers.all') },
            ]}
            value={fingers === 'unusual' ? 'unusual' : 'all'}
            onChange={(which) => changeSettings({ fingers: which === 'unusual' ? 'unusual' : true })}
          />
          <p>{t('fingers.hint')}</p>
        </div>
      )}
      <SwitchList
        surface={surface}
        switches={[
          { name: t('help.pencil'), on: pencil, onChange: (on) => changeSettings({ pencil: on }) },
          { name: t('beatMarker.title'), on: beatMarker, onChange: (on) => changeSettings({ beatMarker: on }) },
          ...(onFollow ? [{ name: t('practice.follow'), on: Boolean(follow), onChange: onFollow }] : []),
          ...(musicText ? [{ name: t('musicText.title'), on: isText, onChange: setText, describedBy: hint }] : []),
        ]}
      />
      {musicText && (
        <p id={hint} className={cx(styles.hint, surface === 'dark' && styles.dark)}>
          {t('musicText.hint')}
        </p>
      )}
    </>
  );
}
