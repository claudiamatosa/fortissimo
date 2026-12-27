import type { ReactNode } from 'react';
import { PlayButton } from '@/design-system/components/actions/PlayButton/PlayButton';
import { Slider } from '@/design-system/components/forms/Slider/Slider';
import { useT } from '@/i18n/useT';
import { timeAt } from '@/logic/audio/pace';
import type { Playback } from '@/logic/audio/usePlayback';
import { cx } from '@/shared/text/cx';
import { formatTime } from '@/shared/text/format';
import styles from './PlaybackBar.module.css';

interface PlaybackBarProps {
  playback: Playback;
  /** Where in the score it is. */
  place: string;
  /** Where Play starts, in words, when something is chosen to start from. */
  from?: string;
  /** Only the play button and the position, to leave room for the music on the full screen. */
  small?: boolean;
  /** Before play, in a song that can be recorded into. */
  record?: ReactNode;
  /** While recording, in place of where the music is. Nothing plays then. */
  recording?: { title: string; detail: string };
  /** The settings: speed, repeat and sound. */
  children?: ReactNode;
}

/** Plays the song, and shows where it is. The same in every mode. */
export function PlaybackBar({ playback, place, from, small, record, recording, children }: PlaybackBarProps) {
  const t = useT();
  const { position, duration, pace, playing, counting, toggle, seek } = playback;
  return (
    <section
      className={cx(styles.bar, small && styles.small)}
      aria-label={t('practice.playback')}
      data-walkthrough="playback"
    >
      <Slider
        surface="bar"
        className={styles.slider}
        label={t('practice.position')}
        valueText={t('practice.at', { time: formatTime(timeAt(pace, position)), place })}
        min={0}
        max={duration}
        step={0.1}
        value={position}
        disabled={Boolean(recording)}
        onChange={seek}
      />
      {!small && record}
      <PlayButton
        surface={small ? 'backing' : 'score'}
        playing={playing}
        count={counting?.beat}
        disabled={Boolean(recording)}
        onClick={toggle}
        aria-label={counting ? t('action.counting', counting) : t(playing ? 'action.pause' : 'action.play')}
      />
      {!small && (
        <>
          {recording ? (
            <p className={styles.place}>
              <strong role="status">{recording.title}</strong>
              <span>{recording.detail}</span>
            </p>
          ) : (
            <p className={styles.place}>
              {from && <strong>{from}</strong>}
              {from ? (
                <span data-testid="measure">{place}</span>
              ) : (
                <>
                  <strong data-testid="measure">{place}</strong>
                  <span data-testid="playback-time">
                    {t('practice.time', {
                      time: formatTime(timeAt(pace, position)),
                      all: formatTime(timeAt(pace, duration)),
                    })}
                  </span>
                </>
              )}
            </p>
          )}
          <div className={styles.settings}>{children}</div>
        </>
      )}
    </section>
  );
}
