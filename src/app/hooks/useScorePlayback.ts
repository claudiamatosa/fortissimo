import { SAMPLE_RATE, type Stereo } from '@claudiamatosa/fortissimo-core/audio/types';
import { barLength, barStart, clickLength, measureAt, meterAt } from '@claudiamatosa/fortissimo-core/score/bars';
import type { TimedNote } from '@claudiamatosa/fortissimo-core/score/performance';
import { type Section, sectionTimes } from '@claudiamatosa/fortissimo-core/score/section';
import type { Violin } from '@claudiamatosa/fortissimo-core/score/types';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { VoiceTracks } from '@/app/components/editor/useVoice';
import { useT } from '@/i18n/useT';
import { type Pace, speedAt, timeAt as timeInPace } from '@/logic/audio/pace';
import { lazyTrack, type Playable } from '@/logic/audio/player';
import { renderMetronome, renderViolin } from '@/logic/audio/render';
import { toneStrength, VOLUMES } from '@/logic/audio/sound';
import { type CountBefore, usePlayback } from '@/logic/audio/usePlayback';
import { practicePace } from '@/logic/project/practicePace';
import { useOpenProject, useProjectStore } from '@/logic/project/projectStore';
import { useSettled } from './useSettled';

/** Enough for a practice violin and clicks, at half the memory. */
const PRACTICE_RATE = SAMPLE_RATE / 2;
/** How often the place is remembered while playing, in seconds. */
const REMEMBER_EVERY = 2;

/** How long a new speed has to stay the same before the sound is made again, in milliseconds. */
const SETTLES_AFTER = 250;
/** Measures in a section before anyone changes it. */
const SECTION = 4;
/** A little after a note starts, in seconds, so that rounding can't land on the note before. */
const JUST_AFTER = 0.001;

export interface Repeat {
  kind: 'off' | 'whole' | 'section';
  section: Section;
  choose: (kind: Repeat['kind']) => void;
  changeSection: (section: Section) => void;
}

const stereoTrack = (recording: () => Stereo) =>
  lazyTrack(SAMPLE_RATE, () => {
    const { left, right } = recording();
    // One side is enough where both are the same, as the piano, and takes half the memory.
    return left === right ? [left] : [left, right];
  });

/** Plays the violin part with the chosen accompaniment, and in Compose with what was sung, says where in the score it is, and remembers the place. */
interface ScorePlaybackOptions {
  voices?: VoiceTracks;
  /** One bar is counted before the music each time play is pressed, as in Practice. */
  countsIn?: boolean;
}

export function useScorePlayback({ voices, countsIn = false }: ScorePlaybackOptions = {}) {
  const t = useT();
  const { changeSettings } = useProjectStore();
  const { project, score, performance, tracks } = useOpenProject();
  const { accompaniment, position: savedPosition, tone = 0 } = project.settings;
  const volumes = { ...VOLUMES, ...project.settings.volumes };
  // As text, so that it only changes when a speed does.
  const paceKey = useSettled(JSON.stringify(practicePace(score, project, performance.cuts)), SETTLES_AFTER);
  const pace = useMemo((): Pace => JSON.parse(paceKey), [paceKey]);
  const [kind, setKind] = useState<Repeat['kind']>('off');
  const [chosenSection, setSection] = useState<Section>({ first: 0, last: 0 });
  // Another score can have fewer measures.
  const section = {
    first: Math.min(chosenSection.first, score.measures - 1),
    last: Math.min(chosenSection.last, score.measures - 1),
  };
  const isSection = kind === 'section';

  const { notes, other, clicks, duration, writtenAt, timeOf } = performance;
  // Songs from sheet music have no original, and no backing without a piano part. Which there are is read from the
  // song: reading a track makes its copy, which waits until it is heard.
  const hasOriginal = Boolean(project.original);
  const hasBacking = Boolean(project.backing);
  const recordings = useMemo(
    () => ({
      ...(hasBacking && { backing: stereoTrack(() => tracks.backing!) }),
      ...(hasOriginal && { original: stereoTrack(() => tracks.original!) }),
    }),
    [tracks, hasOriginal, hasBacking],
  );
  const playable = useMemo((): Record<string, Playable> => {
    const violin =
      (line: TimedNote[]): Playable =>
      (pace) => {
        const inPace = (seconds: number) => timeInPace(pace, seconds);
        const timed = line.map((note) => ({ ...note, start: inPace(note.start), end: inPace(note.end) }));
        return { channels: [renderViolin(timed, inPace(duration), PRACTICE_RATE)], sampleRate: PRACTICE_RATE };
      };
    return {
      violin: violin(notes),
      // It is loaded when it is first heard, so songs with one violin take no more memory.
      ...(other && { second: violin(other) }),
      metronome: (pace) => {
        const timed = clicks.map((click) => ({ ...click, time: timeInPace(pace, click.time) }));
        return {
          channels: [renderMetronome(timed, timeInPace(pace, duration), PRACTICE_RATE)],
          sampleRate: PRACTICE_RATE,
        };
      },
      ...recordings,
      ...voices,
    };
  }, [notes, other, clicks, duration, recordings, voices]);
  const { muted = [], voice: isVoiceHeard = true } = project.settings;
  /** A muted violin is silent together with what was recorded for it. */
  const isHeard = (violin: Violin) => !other || !muted.includes(violin);
  const voiceLevel = isVoiceHeard ? volumes.voice / 100 : 0;
  const levels = {
    violin: isHeard(1) ? volumes.violin / 100 : 0,
    second: isHeard(2) ? volumes.second / 100 : 0,
    original: accompaniment.startsWith('original') ? volumes.recording / 100 : 0,
    backing: accompaniment.startsWith('backing') ? volumes.recording / 100 : 0,
    voice: isHeard(1) ? voiceLevel : 0,
    secondVoice: isHeard(2) ? voiceLevel : 0,
    metronome: accompaniment.endsWith('metronome') ? volumes.metronome / 100 : 0,
  };
  // A section after the end of the recording can't be heard, so then everything repeats.
  const heard = isSection ? sectionTimes(section, score, performance) : undefined;
  const loop = kind === 'off' ? undefined : (heard ?? { from: 0, to: duration });
  // One bar of clicks before the music, at the speed of the bar that play starts in, so there is time to get ready.
  const countBefore: CountBefore = (from) => {
    if (!countsIn || project.settings.countIn === false) return undefined;
    const measure = Math.min(score.measures - 1, measureAt(score, Math.max(0, writtenAt(from))));
    const length = barLength(meterAt(score, measure));
    const beats = Math.round(length / clickLength(meterAt(score, measure)));
    const start = barStart(score, measure);
    const bar = timeOf(start + length - 1) - timeOf(start);
    const seconds = bar / beats / speedAt(pace, from);
    if (!(beats >= 1 && beats <= 16) || !(seconds > 0.1 && seconds < 3)) return undefined;
    return { beats, seconds, level: Math.max(0.4, volumes.metronome / 100) };
  };
  const playback = usePlayback(playable, levels, duration, {
    startAt: Math.min(savedPosition, duration),
    pace,
    loop,
    countBefore,
    tones: { violin: toneStrength(tone), second: toneStrength(tone) },
  });

  const { playing, position, seek } = playback;
  const written = Math.max(0, writtenAt(position));

  // When the recordings are rearranged, the same place in the score is at another time.
  const place = useRef({ tracks, written });
  useEffect(() => {
    if (place.current.tracks !== tracks) seek(timeOf(place.current.written));
    place.current = { tracks, written };
  });

  const measure = measureAt(score, written);
  const remembered = playing ? Math.floor(position / REMEMBER_EVERY) * REMEMBER_EVERY : position;
  // biome-ignore lint/correctness/useExhaustiveDependencies: only a new place is worth remembering.
  useEffect(() => {
    if (remembered !== savedPosition)
      changeSettings({ position: remembered, measure: measure + 1, finished: remembered >= duration - JUST_AFTER });
  }, [remembered]);

  const placeText = t('practice.place', {
    measure: measure + 1,
    total: score.measures,
    beat: Math.floor((written - barStart(score, measure)) / clickLength(meterAt(score, measure))) + 1,
  });
  const repeat: Repeat = {
    kind,
    section,
    choose: (next) => {
      // A first section starts where the music is.
      if (next === 'section' && !isSection && chosenSection.last === 0)
        setSection({ first: measure, last: Math.min(score.measures - 1, measure + SECTION - 1) });
      setKind(next);
    },
    changeSection: setSection,
  };
  const timeAt = (at: number) => Math.min(duration, timeOf(at) + JUST_AFTER);
  return {
    playback,
    written,
    place: placeText,
    repeat,
    /** The written positions being repeated, to mark in the score. */
    marked: heard ? { from: barStart(score, section.first), to: barStart(score, section.last + 1) } : undefined,
    goTo: (at: number) => playback.seek(timeAt(at)),
  };
}
