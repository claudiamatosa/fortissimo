import { encodeWav } from '@claudiamatosa/fortissimo-core/audio/wav';
import {
  barLength,
  barStart,
  clickLength,
  measureAt,
  meterAt,
  totalLength,
} from '@claudiamatosa/fortissimo-core/score/bars';
import { addMeasure, scoreUntil } from '@claudiamatosa/fortissimo-core/score/edit';
import { endOf } from '@claudiamatosa/fortissimo-core/score/items';
import { toMusicXml } from '@claudiamatosa/fortissimo-core/score/musicxml';
import { findKey } from '@claudiamatosa/fortissimo-core/score/score';
import { TICKS_PER_QUARTER } from '@claudiamatosa/fortissimo-core/score/ticks';
import type { Key, Score, SungNote } from '@claudiamatosa/fortissimo-core/score/types';
import { openViolin } from '@claudiamatosa/fortissimo-core/score/violins';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { partNames } from '@/app/helpers/partNames';
import { shownHelp } from '@/app/helpers/shownHelp';
import { useT } from '@/i18n/useT';
import { LEAD, MicrophoneError, type MicrophoneProblem, Recorder } from '@/logic/audio/recorder';
import { VOLUMES } from '@/logic/audio/sound';
import { addIdea, rewriteIdea } from '@/logic/project/ideas';
import { nextIdea } from '@/logic/project/kept';
import { isShortEnough } from '@/logic/project/longest';
import { ownSpeed } from '@/logic/project/practicePace';
import { useOpenProject, useProjectStore } from '@/logic/project/projectStore';
import { musicAlong } from '@/logic/recording/along';
import { notesIn } from '@/logic/recording/notes';
import { pieceOf } from '@/logic/recording/pieces';
import { HEARD_PER_SECOND, PitchFinder } from '@/logic/recording/pitch';
import { hasOwnKey, type Take, type TakeStyle, writeTake } from '@/logic/recording/take';

/** How often the page follows the recording, in milliseconds. */
const FOLLOW_EVERY = 50;
/** How often the notes are looked for again, in seconds: drawing them takes a moment. */
const WRITE_EVERY = 1;
/** A first note can begin a little before the beat, in seconds. Anything earlier is breath or a click. */
const EARLY = 0.2;
const SHORTEST_NOTE = 0.09;
/** Set once someone has read where the sound goes. */
const EXPLAINED = 'microphone-explained';

const wasExplained = () => {
  try {
    return localStorage.getItem(EXPLAINED) !== null;
  } catch {
    return false;
  }
};

const canGrow = (score: Score) => isShortEnough({ ...score, measures: score.measures + 1 });

/** The score with measures up to a place, as far as that is possible. */
function grow(score: Score, until: number, mayGrow = canGrow) {
  let next = score;
  while (totalLength(next) <= until && mayGrow(next)) next = addMeasure(next).score;
  return next;
}

/** The measure after the last note. */
const nextMeasure = (score: Score) => {
  const last = score.notes.at(-1);
  return last ? measureAt(score, endOf(last) - 1) + 1 : 0;
};

/** One measure of clicks at a place in the score. */
function clicksAt(score: Score, measure: number) {
  const meter = meterAt(score, measure);
  const seconds = (ticks: number) => (ticks * 60) / (TICKS_PER_QUARTER * score.bpm);
  const [bar, beat] = [barLength(meter), clickLength(meter)];
  const clicks = Array.from({ length: Math.ceil(bar / beat) }, (_, i) => ({
    time: seconds(i * beat),
    strong: i === 0,
  }));
  return { measure: { seconds: seconds(bar), clicks }, beat: seconds(beat) };
}

/** Whether the score is still as a recording left it. */
const isSame = (a: Score, b: Score) =>
  a.notes === b.notes && a.key === b.key && a.bpm === b.bpm && a.measures === b.measures && a.meters === b.meters;

interface Session {
  recorder: Recorder;
  finder?: PitchFinder;
  /** Where in the score it begins, in ticks. */
  start: number;
  bpm: number;
  beat: number;
  /** When the notes were last looked for, in seconds. */
  lookedAt: number;
}

/** What was heard, in seconds from the first beat. */
function notesOf({ recorder, finder }: Session, key?: Key): SungNote[] {
  if (!finder) return [];
  const { soundFrom } = recorder;
  const skip = Math.max(0, Math.ceil((-EARLY - soundFrom) * HEARD_PER_SECOND));
  const from = soundFrom + skip / HEARD_PER_SECOND;
  return notesIn(finder.heard.slice(skip), key)
    .map((n) => ({ ...n, start: Math.max(0, n.start + from), end: n.end + from }))
    .filter((n) => n.end - n.start >= SHORTEST_NOTE);
}

/** A page without notes, for an idea in the time signature of the song. */
const emptyPage = ({ key, bpm, meters }: Score): Score => ({
  notes: [],
  key,
  bpm,
  meters: [{ ...meters[0], measure: 0 }],
  measures: 1,
});

/** Only the measures with notes, as an idea is put between others. */
const withoutEnd = (score: Score) => scoreUntil(score, nextMeasure(score));

type Phase = 'off' | 'explaining' | 'asking' | 'counting' | 'recording';

interface Written {
  take: Take;
  /** The score before it, to write it again in another rhythm. */
  before: Score;
  after: Score;
  style: TakeStyle;
  hasSound: boolean;
  /** The number of the idea it is in, and not on the page. */
  idea?: number;
}

interface RecordingOptions {
  /** Where it begins: the chosen measure, or else after the last note. */
  measure?: number;
  /** Before the microphone opens. Nothing may play then. */
  onStart: () => void;
}

/** Records into the open song. The notes appear while someone sings, and are written once it stops. */
export function useRecording({ measure, onStart }: RecordingOptions) {
  const t = useT();
  const { addTake, addIdeaTake, deleteVoice } = useProjectStore();
  const { project, endings, ideas, ...open } = useOpenProject();
  /** Records an idea, on an empty page of its own. */
  const [isIdea, setIdea] = useState(false);
  const key = hasOwnKey(open.score) ? open.score.key : undefined;
  const score = useMemo(() => (isIdea ? emptyPage(open.score) : open.score), [isIdea, open.score]);
  // An imported song keeps the measures of its recording or file. An idea is on a page of its own.
  const isWritten = open.written;
  const mayGrow = useCallback(
    (page: Score, idea = isIdea) => (idea || isWritten) && canGrow(page),
    [isIdea, isWritten],
  );
  const [phase, setPhase] = useState<Phase>('off');
  const [left, setLeft] = useState(0);
  /** Where in the score the recording is, in ticks. */
  const [at, setAt] = useState(0);
  const [heard, setHeard] = useState<Pick<Take, 'start' | 'bpm' | 'notes'>>();
  const [problem, setProblem] = useState<MicrophoneProblem | 'nothing'>();
  const [written, setWritten] = useState<Written>();
  const session = useRef<Session>(undefined);
  /** Counts requests for the microphone, as one can be answered after it was cancelled. */
  const request = useRef(0);

  /** It is still as it was left, so it can be written again in another rhythm. */
  const isLeft =
    written &&
    (written.idea === undefined
      ? isSame(written.after, open.score)
      : ideas.find((idea) => idea.id === written.idea)?.kept.score === written.after);

  const { fingers } = project.settings;
  const preview = useMemo(() => {
    if (!heard) return undefined;
    // In the key the page has, which would otherwise change with every few notes.
    return grow(writeTake(score, heard, 'easy', mayGrow, score.key).score, at, mayGrow);
  }, [score, heard, at, mayGrow]);
  const measures = preview?.measures;
  // biome-ignore lint/correctness/useExhaustiveDependencies: drawing takes a moment, so only for new notes or measures.
  const drawn = useMemo(
    () =>
      preview && {
        score: preview,
        musicXml: toMusicXml(preview, project.title, partNames(t, preview), shownHelp({ fingers })),
      },
    [score, heard, measures],
  );

  const end = () => {
    request.current++;
    session.current?.recorder.close();
    session.current = undefined;
    setPhase('off');
    setHeard(undefined);
  };

  const stop = () => {
    const now = session.current;
    if (!now || now.recorder.position < 0) return end();
    const notes = notesOf(now, key);
    const { sound, sampleRate } = now.recorder.stop();
    end();
    if (!notes.length) return setProblem('nothing');
    const take: Take = { id: crypto.randomUUID(), start: now.start, bpm: now.bpm, lead: LEAD, notes };
    const voice = encodeWav(sound, undefined, sampleRate);
    const { score: after } = writeTake(score, take, 'easy', mayGrow, key ?? findKey(notes));
    const common = { take, before: score, style: 'easy' as const, hasSound: true };
    if (!isIdea) {
      addTake(after, take, voice);
      return setWritten({ ...common, after });
    }
    const music = withoutEnd(after);
    addIdeaTake(addIdea({ score: music, pieces: [pieceOf(music, take)] }), take, voice);
    setWritten({ ...common, after: music, idea: nextIdea(ideas) });
  };

  const follow = () => {
    const now = session.current;
    if (!now) return;
    const { position } = now.recorder;
    if (position < 0) return setLeft(Math.ceil(-position / now.beat));
    const place = now.start + (position * now.bpm * TICKS_PER_QUARTER) / 60;
    // The song is as long as it can be.
    if (totalLength(grow(preview ?? score, place, mayGrow)) <= place) return stop();
    setPhase('recording');
    setAt(place);
    if (position - now.lookedAt < WRITE_EVERY) return;
    now.lookedAt = position;
    setHeard({ start: now.start, bpm: now.bpm, notes: notesOf(now, key) });
  };

  // The timer and the microphone last longer than what they were started with.
  const latest = useRef({ stop, follow });
  useEffect(() => {
    latest.current = { stop, follow };
  });
  const isListening = phase === 'counting' || phase === 'recording';
  useEffect(() => {
    if (!isListening) return;
    const timer = setInterval(() => latest.current.follow(), FOLLOW_EVERY);
    return () => clearInterval(timer);
  }, [isListening]);
  // What was recorded is written when someone goes to another page.
  useEffect(
    () => () => {
      request.current++;
      if (session.current) latest.current.stop();
    },
    [],
  );

  const begin = async () => {
    onStart();
    setProblem(undefined);
    setWritten(undefined);
    const id = ++request.current;
    // An ending that is still empty begins at its own measure, even when the one before it is empty too.
    const isEmpty = endings && !score.notes.some((n) => n.start >= barStart(score, endings.measure));
    const first = isIdea ? 0 : (measure ?? (isEmpty ? endings.measure : nextMeasure(score)));
    // In the speed of the movement it goes into.
    const timed = isIdea ? score : { ...score, bpm: ownSpeed(project, score, first) };
    const clicks = clicksAt(timed, first);
    const volume = (project.settings.volumes?.metronome ?? VOLUMES.metronome) / 100;
    const volumes = { ...VOLUMES, ...project.settings.volumes };
    const [own, beside] = openViolin(score) === 1 ? (['violin', 'second'] as const) : (['second', 'violin'] as const);
    const levels = {
      // An ending follows on from what is before it.
      ...(first === endings?.measure && { own: volumes[own] / 100 }),
      ...(project.settings.hearOther && { other: volumes[beside] / 100 }),
    };
    try {
      const recorder = await Recorder.start({
        measure: clicks.measure,
        volume,
        ...(!isIdea && { along: (rate) => musicAlong(timed, first, levels, rate) }),
        onSound: (piece, sampleRate) => {
          const now = session.current;
          if (!now) return;
          now.finder ??= new PitchFinder(sampleRate);
          now.finder.add(piece);
        },
        onEnd: () => latest.current.stop(),
      });
      if (id !== request.current) return recorder.close();
      const start = barStart(score, first);
      session.current = { recorder, start, bpm: timed.bpm, beat: clicks.beat, lookedAt: 0 };
      setLeft(clicks.measure.clicks.length);
      setAt(start);
      setHeard({ start, bpm: timed.bpm, notes: [] });
      setPhase('counting');
    } catch (error) {
      if (id !== request.current) return;
      setPhase('off');
      setProblem(error instanceof MicrophoneError ? error.problem : 'failed');
    }
  };

  // The page or the empty one has to be there first, so the microphone waits for it to be drawn.
  // biome-ignore lint/correctness/useExhaustiveDependencies: once for each recording.
  useEffect(() => {
    if (phase === 'asking') void begin();
  }, [phase]);

  return {
    phase,
    isOn: phase === 'asking' || isListening,
    /** Beats until it starts. */
    left: phase === 'counting' ? left : undefined,
    at,
    /** Counted from 1. */
    measure: preview ? measureAt(preview, at) + 1 : undefined,
    /** The page with what was heard so far. */
    preview: isListening ? drawn : undefined,
    problem,
    isIdea,
    /** Into the page, or an idea that is kept beside it. */
    start: (what: 'page' | 'idea' = 'page') => {
      if (phase !== 'off') return;
      setIdea(what === 'idea');
      setPhase(wasExplained() ? 'asking' : 'explaining');
    },
    explained: () => {
      try {
        localStorage.setItem(EXPLAINED, '1');
      } catch {
        // It is shown again next time.
      }
      setPhase('asking');
    },
    stop,
    dismiss: () => {
      setPhase('off');
      setProblem(undefined);
    },
    /** The last recording, for as long as nothing else has changed. */
    written:
      written && isLeft
        ? {
            /** The number of the idea, when it isn't on the page. */
            idea: written.idea,
            count: written.after.notes.filter((n) => !written.before.notes.includes(n)).length,
            style: written.style,
            hasSound: written.hasSound,
            changeStyle: (style: TakeStyle) => {
              const { before, take, idea } = written;
              const grows = (page: Score) => mayGrow(page, written.idea !== undefined);
              const { score: next } = writeTake(before, take, style, grows, written.after.key);
              const after = idea === undefined ? next : withoutEnd(next);
              if (idea === undefined) addTake(after, take);
              else addIdeaTake(rewriteIdea(idea, { score: after, pieces: [pieceOf(after, take)] }), take);
              setWritten({ ...written, after, style });
            },
            deleteSound: () => {
              deleteVoice(written.take.id);
              setWritten({ ...written, hasSound: false });
            },
          }
        : undefined,
  };
}

export type Recording = ReturnType<typeof useRecording>;
