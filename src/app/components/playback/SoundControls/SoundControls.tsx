import { useId } from 'react';
import { SoundSlider } from '@/app/components/playback/SoundSlider/SoundSlider';
import { useViolins } from '@/app/hooks/useViolins';
import { Choice } from '@/design-system/components/forms/Choice/Choice';
import { Switch } from '@/design-system/components/forms/Switch/Switch';
import { SwitchList } from '@/design-system/components/forms/SwitchList/SwitchList';
import { useT } from '@/i18n/useT';
import { BRIGHTEST, VOLUMES, type Volumes, WARMEST } from '@/logic/audio/sound';
import { accompanimentFor, hasMetronome, type Recording, recordingIn } from '@/logic/project/accompaniment';
import { useOpenProject, useProjectStore } from '@/logic/project/projectStore';
import styles from './SoundControls.module.css';

/** What plays with the violin, how loud each sound is, and how warm or bright the violin is. */
export function SoundControls({ voice = false, canRecord = false }: { voice?: boolean; canRecord?: boolean }) {
  const t = useT();
  const id = useId();
  const { changeSettings } = useProjectStore();
  const { project, leavesRecording, fromSheet } = useOpenProject();
  const {
    accompaniment,
    volumes,
    tone = 0,
    followScore = false,
    countIn = true,
    voice: isHeard = true,
    voiceLine = true,
    hearOther = false,
  } = project.settings;
  const violins = useViolins();
  const recording = recordingIn(accompaniment);
  const metronome = hasMetronome(accompaniment);
  const recordings: Recording[] = [
    'none',
    ...(project.backing ? ['backing' as const] : []),
    ...(project.original ? ['original' as const] : []),
  ];

  const volume = (sound: keyof Volumes, name: string) => {
    const value = volumes?.[sound] ?? VOLUMES[sound];
    return (
      <SoundSlider
        label={t('sound.volume', { sound: name })}
        valueText={t('sound.percent', { value })}
        min={0}
        max={100}
        step={5}
        value={value}
        onChange={(next) => changeSettings({ volumes: { ...volumes, [sound]: next } })}
      />
    );
  };
  const toneName = tone === 0 ? 'sound.natural' : tone < 0 ? 'sound.warm' : 'sound.bright';
  return (
    <div className={styles.sound}>
      {recordings.length > 1 && (
        <Choice
          label={t('sound.with')}
          layout="menu"
          options={recordings.map((value) => ({ value, label: t(`track.${value}`) }))}
          value={recording}
          onChange={(next) => changeSettings({ accompaniment: accompanimentFor(next, metronome) })}
        />
      )}
      {violins.areTwo && (
        <div className={styles.voice}>
          <SwitchList
            switches={([1, 2] as const).map((violin) => ({
              name: violins.nameOf(violin),
              on: !violins.isMuted(violin),
              onChange: () => violins.toggleMute(violin),
            }))}
          />
        </div>
      )}
      {voice && (
        <div className={styles.voice}>
          <SwitchList
            switches={[
              { name: t('sound.voice'), on: isHeard, onChange: (on) => changeSettings({ voice: on }) },
              { name: t('sound.voiceLine'), on: voiceLine, onChange: (on) => changeSettings({ voiceLine: on }) },
            ]}
          />
        </div>
      )}
      <div className={styles.switch}>
        <span id={`${id}-metronome`}>{t('sound.metronome')}</span>
        <Switch
          on={metronome}
          labelledBy={`${id}-metronome`}
          onChange={(on) => changeSettings({ accompaniment: accompanimentFor(recording, on) })}
        />
      </div>
      <div>
        <div className={styles.switch}>
          <span id={`${id}-count`}>{t('sound.countIn')}</span>
          <Switch on={countIn} labelledBy={`${id}-count`} onChange={(on) => changeSettings({ countIn: on })} />
        </div>
        <p className={styles.hint}>{t('sound.countInHint')}</p>
      </div>
      {canRecord && violins.areTwo && (
        <div>
          <div className={styles.switch}>
            <span id={`${id}-other`}>{t('sound.hearOther')}</span>
            <Switch on={hearOther} labelledBy={`${id}-other`} onChange={(on) => changeSettings({ hearOther: on })} />
          </div>
          <p className={styles.hint}>{t('sound.hearOtherHint')}</p>
        </div>
      )}
      <div className={styles.volumes}>
        {!violins.areTwo && volume('violin', t('sound.violin'))}
        {violins.areTwo && !violins.isMuted(1) && volume('violin', violins.nameOf(1))}
        {violins.areTwo && !violins.isMuted(2) && volume('second', violins.nameOf(2))}
        {recording !== 'none' && volume('recording', t(`track.${recording}`))}
        {voice && isHeard && volume('voice', t('sound.voice'))}
        {metronome && volume('metronome', t('sound.metronome'))}
        <SoundSlider
          label={t('sound.tone')}
          valueText={t(toneName, { steps: Math.abs(tone) })}
          min={WARMEST}
          max={BRIGHTEST}
          step={1}
          value={tone}
          onChange={(next) => changeSettings({ tone: next })}
        />
      </div>
      {/* Sheet music has no recording: its piano is played from the score, so it always follows it. */}
      {leavesRecording && !fromSheet && (
        <div className={styles.match}>
          <div className={styles.switch}>
            <span id={`${id}-match`}>{t('followScore.title')}</span>
            <Switch
              on={followScore}
              labelledBy={`${id}-match`}
              onChange={(on) => changeSettings({ followScore: on })}
            />
          </div>
          <p>{t('followScore.hint')}</p>
        </div>
      )}
    </div>
  );
}
