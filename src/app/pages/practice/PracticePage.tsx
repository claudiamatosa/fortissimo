import { useState } from 'react';
import { SongShell } from '@/app/components/layout/SongShell/SongShell';
import { KeepPiece } from '@/app/components/pieces/KeepPiece/KeepPiece';
import { MovementPanel } from '@/app/components/playback/MovementPanel/MovementPanel';
import { PlaybackBar } from '@/app/components/playback/PlaybackBar/PlaybackBar';
import { RepeatPanel } from '@/app/components/playback/RepeatPanel/RepeatPanel';
import { SoundPanel } from '@/app/components/playback/SoundPanel/SoundPanel';
import { SpeedPanel } from '@/app/components/playback/SpeedPanel/SpeedPanel';
import { CopyReminder } from '@/app/components/saving/CopyReminder/CopyReminder';
import { FileAdded } from '@/app/components/saving/FileAdded/FileAdded';
import { useMovements } from '@/app/hooks/useMovements';
import { usePencil } from '@/app/hooks/usePencil';
import { useReturnFocus } from '@/app/hooks/useReturnFocus';
import { useScorePlayback } from '@/app/hooks/useScorePlayback';
import { useShortcuts } from '@/app/hooks/useShortcuts';
import { useSpeed } from '@/app/hooks/useSpeed';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import { useT } from '@/i18n/useT';
import { accompanimentFor, hasMetronome, recordingIn } from '@/logic/project/accompaniment';
import { useOpenProject, useProjectStore } from '@/logic/project/projectStore';
import { SMALL_SCREEN, useMediaQuery } from '@/shared/hooks/useMediaQuery';
import { FullScreenScore } from './components/layout/FullScreenScore/FullScreenScore';
import { MorePanel } from './components/panels/MorePanel/MorePanel';
import { PlayingHelp } from './components/panels/PlayingHelp/PlayingHelp';
import { ScoreReader } from './components/score/ScoreReader/ScoreReader';
import styles from './PracticePage.module.css';
import { useFullScreen } from './useFullScreen';

const NEXT_REPEAT = { off: 'whole', whole: 'section', section: 'off' } as const;

/** Plays along at any speed. Where every song opens. */
export function PracticePage() {
  const t = useT();
  const { project } = useOpenProject();
  const { changeSettings } = useProjectStore();
  const { accompaniment, beatMarker } = project.settings;
  const { playback, written, place, repeat, marked, goTo } = useScorePlayback({ countsIn: true });
  const movements = useMovements(written, goTo);
  const { bpm, change: changeSpeed } = useSpeed({ movements });
  const [follow, setFollow] = useState(true);
  const { isFull, open, close } = useFullScreen();
  const fullScreenButton = useReturnFocus(isFull);
  const pencil = usePencil();
  const isSmall = useMediaQuery(SMALL_SCREEN);
  const slower = () => changeSpeed(bpm - 1);
  const faster = () => changeSpeed(bpm + 1);
  useShortcuts({
    ' ': playback.toggle,
    '-': slower,
    '+': faster,
    // The same key as plus, without Shift.
    '=': faster,
    r: () => repeat.choose(NEXT_REPEAT[repeat.kind]),
    m: () =>
      changeSettings({ accompaniment: accompanimentFor(recordingIn(accompaniment), !hasMetronome(accompaniment)) }),
    f: isFull ? close : open,
    // There is no room for the tools on the full screen.
    p: () => !isFull && pencil.toggle(),
    ...(movements && { pagedown: movements.next, pageup: movements.previous }),
  });

  const music = {
    position: written,
    playing: playback.playing,
    follow,
    beatMarker,
    marked,
    place,
    onChoose: goTo,
    onSection: repeat.changeSection,
  };

  // Playback belongs to this component, so it goes on when the score opens on the full screen and closes.
  if (isFull)
    return (
      <FullScreenScore onClose={close} bar={<PlaybackBar small playback={playback} place={place} />}>
        <ScoreReader {...music} full />
      </FullScreenScore>
    );
  return (
    <SongShell
      title={t('practice.title', { title: project.title })}
      actions={
        <button
          ref={fullScreenButton}
          type="button"
          className={styles.fullScreen}
          aria-label={t('practice.fullScreen')}
          onClick={open}
        >
          <Icon name="full-screen" />
        </button>
      }
      shortcuts={[
        { keys: t('shortcuts.spaceKey'), does: t('shortcuts.play') },
        { keys: '− +', does: t('shortcuts.speed') },
        { keys: 'R', does: t('shortcuts.repeat') },
        { keys: 'M', does: t('shortcuts.metronome') },
        { keys: 'F', does: t('shortcuts.fullScreen') },
        { keys: 'P', does: t('shortcuts.pencil') },
        ...(movements ? [{ keys: t('shortcuts.pageKeys'), does: t('shortcuts.movement') }] : []),
      ]}
      bar={
        <PlaybackBar playback={playback} place={place}>
          {movements && !isSmall && <MovementPanel movements={movements} />}
          <SpeedPanel movements={movements} />
          <RepeatPanel repeat={repeat} />
          {isSmall ? (
            <MorePanel follow={follow} onFollow={setFollow} onPencil={pencil.open} movements={movements} />
          ) : (
            <SoundPanel />
          )}
        </PlaybackBar>
      }
    >
      <div className={styles.music}>
        <CopyReminder />
        <FileAdded />
        <ScoreReader {...music} pencil={pencil} />
        <KeepPiece />
      </div>
      {!isSmall && <PlayingHelp position={written} follow={follow} onFollow={setFollow} />}
    </SongShell>
  );
}
