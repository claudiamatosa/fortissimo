import { describeChange, type ScoreChange } from '@claudiamatosa/fortissimo-core/score/describe';
import type { PencilMark } from '@claudiamatosa/fortissimo-core/score/marks';
import { bpmAt } from '@claudiamatosa/fortissimo-core/score/tempo';
import type { Score, ViolinLine } from '@claudiamatosa/fortissimo-core/score/types';
import { lineOf, withViolin } from '@claudiamatosa/fortissimo-core/score/violins';
import { type VoicePiece, withinScore } from '@/logic/recording/pieces';
import type { Endings } from './endings';
import type { Idea } from './kept';

/**
 * The notes are of the first violin, whichever was open. Measures, time signatures and tempo only for songs that are
 * written here, where they can change. The key also for imported songs that were composed.
 */
interface ScoreVersion
  extends Pick<Score, 'notes' | 'rests' | 'signs' | 'tuplets' | 'movements'>,
    Partial<Pick<Score, 'measures' | 'meters' | 'key' | 'bpm'>> {
  /** The second violin, in a song with two. */
  second?: ViolinLine;
  /** What was recorded, and where it is in this version. */
  pieces?: VoicePiece[];
  /** Other endings that were tried. */
  endings?: Endings;
  /** Tunes that are kept with the song and aren't in the score. */
  ideas?: Idea[];
  /** How many changes led here from the generated score. */
  changes: number;
}

/** Steps through changes to one score. `null` stands for the score as it was generated. */
export interface ScoreHistory {
  past: (ScoreVersion | null)[];
  present: ScoreVersion | null;
  future: (ScoreVersion | null)[];
  /** Missing until something is written with the pencil. */
  pencil?: PencilHistory;
}

interface PageChange {
  marks?: PencilMark[];
  pieces?: VoicePiece[];
  endings?: Endings;
  ideas?: Idea[];
  sameStep?: boolean;
}

/** Both, when measures take their pencil marks with them. */
export type Step = 'score' | 'pencil' | 'both';

/** Steps through pencil marks. Each version lists the marks there were, so that every mark is kept once. */
export interface PencilHistory {
  marks: PencilMark[];
  past: number[][];
  present: number[];
  future: number[][];
  /** What was changed, latest last, as undo goes back through notes and marks together. */
  done: Step[];
  undone: Step[];
}

const MOST_STEPS = 100;
export const NO_HISTORY: ScoreHistory = { past: [], present: null, future: [] };

export const changeCount = (history?: ScoreHistory) => history?.present?.changes ?? 0;

/** With the first violin open. */
export function applyHistory(generated: Score, history?: ScoreHistory): Score {
  if (!history?.present) return generated;
  const { changes: _, pieces: _p, endings: _e, ideas: _i, second, ...own } = history.present;
  const { notes, rests, signs, tuplets, ...page } = own;
  const { other: _o, ...first } = generated;
  return {
    ...first,
    ...page,
    notes,
    rests,
    signs,
    tuplets,
    ...(second && { other: { violin: 2, ...second } }),
  };
}

/** What each change did, latest last. `earlier` counts those that are too long ago to be listed. */
export interface ChangeList {
  changes: ScoreChange[];
  earlier: number;
}

export function listChanges(generated: Score, history = NO_HISTORY): ChangeList {
  const { past, present } = history;
  if (!present) return { changes: [], earlier: 0 };
  // Back to the generated score, or as far as the history goes.
  const versions = [...past.slice(past.lastIndexOf(null) + 1), present] as ScoreVersion[];
  // Versions from before movements were kept have those the piece came with.
  const withMovements = versions.map((v) => ('movements' in v ? v : { ...v, movements: generated.movements }));
  const before: (Score | ScoreVersion)[] = past.includes(null) ? [generated, ...withMovements] : withMovements;
  const changes = before.slice(1).map((version, i) => {
    const { changes: _, ...parts } = version as ScoreVersion;
    return describeChange(before[i], { ...generated, ...parts });
  });
  return { changes, earlier: present.changes - changes.length };
}

const step = (history: ScoreHistory, present: ScoreVersion | null, kind: Step = 'score'): ScoreHistory => ({
  ...withStep(history, kind),
  past: [...history.past, history.present].slice(-MOST_STEPS),
  present,
  future: [],
});

export const record = (history = NO_HISTORY, { notes, rests, signs, tuplets }: Score) =>
  step(history, { notes, rests, signs, ...(tuplets && { tuplets }), changes: changeCount(history) + 1 });

/**
 * The same for a song that is written here, where measures, the time signature, the key and the tempo change too.
 * `marks` are the pencil marks, if they moved with the measures, and `pieces` what was recorded, if that changed.
 * `sameStep` writes over the last change, such as the same recording in another rhythm.
 */
export function recordPage(history = NO_HISTORY, score: Score, change: PageChange = {}): ScoreHistory {
  const { marks, pieces = history.present?.pieces, ideas = history.present?.ideas, sameStep } = change;
  // Leaving them out keeps them, and undefined takes them away.
  const endings = 'endings' in change ? change.endings : history.present?.endings;
  const { notes, rests, signs, tuplets, measures, meters, key, bpm, other, movements } = withViolin(score, 1);
  const changes = changeCount(history) + 1;
  const next = {
    notes,
    rests,
    signs,
    ...(tuplets && { tuplets }),
    // An empty list says that there are none, where the piece came with some.
    ...(movements && { movements }),
    measures,
    meters,
    key,
    bpm,
    ...(other && { second: lineOf(other) }),
    ...(pieces && { pieces: withinScore(pieces, score) }),
    ...(endings && { endings }),
    ...(ideas && { ideas }),
    changes,
  };
  const { past, present, pencil } = history;
  // A slider gives many tempos on the way to one.
  const before = past.at(-1);
  const place = present && before && onlyTempo(before, present);
  if (present && (sameStep || (place !== undefined && place === onlyTempo(present, next))))
    return {
      ...history,
      present: { ...next, changes: present.changes },
      future: [],
      ...(pencil && { pencil: { ...pencil, future: [], undone: [] } }),
    };
  if (!pencil || !marks) return step(history, next);
  const both = step(history, next, 'both');
  return { ...both, pencil: { ...both.pencil!, ...marksAfter(pencil, marks) } };
}

/**
 * The history of an imported song, whose measures, time signature and tempo come from its recording or file and stay
 * as `own` has them. Undefined when the latest change would alter them, as the backing would no longer be in time.
 */
export function inOwnTime(history: ScoreHistory, own: Pick<Score, 'measures' | 'meters' | 'bpm'>) {
  if (!history.present) return history;
  const { measures, meters, bpm, ...rest } = history.present;
  const isSame =
    (measures === undefined || measures === own.measures) &&
    (bpm === undefined || bpm === own.bpm) &&
    (meters === undefined || JSON.stringify(meters) === JSON.stringify(own.meters));
  return isSame ? { ...history, present: rest } : undefined;
}

/** Every recording that some version still has, so that undo and redo can bring it back. */
export const takesIn = (history?: ScoreHistory) =>
  new Set(
    [history?.present, ...(history?.past ?? []), ...(history?.future ?? [])].flatMap((version) =>
      [
        version?.pieces,
        ...(version?.endings?.list ?? []).map((ending) => ending.kept?.pieces),
        ...(version?.ideas ?? []).map((idea) => idea.kept.pieces),
      ].flatMap((pieces) => pieces?.map((piece) => piece.take) ?? []),
    ),
  );

/** The measure from which the tempo differs between two versions, when nothing else does. */
function onlyTempo(a: ScoreVersion, b: ScoreVersion): number | undefined {
  const isSame =
    (['notes', 'rests', 'signs', 'tuplets', 'measures', 'meters', 'key'] as const).every(
      (part) => a[part] === b[part],
    ) &&
    Boolean(a.second) === Boolean(b.second) &&
    (['notes', 'rests', 'tuplets'] as const).every((part) => a.second?.[part] === b.second?.[part]);
  if (!isSame) return undefined;
  const untimed = ({ movements = [] }: ScoreVersion) => JSON.stringify(movements.map(({ bpm: _, ...rest }) => rest));
  if (untimed(a) !== untimed(b)) return undefined;
  const speedAt = ({ bpm = 0, movements }: ScoreVersion, measure: number) => bpmAt({ bpm, movements }, measure);
  const starts = [0, ...(b.movements ?? []).map(({ measure }) => measure)];
  return starts.find((measure) => speedAt(a, measure) !== speedAt(b, measure));
}

export const reset = (history = NO_HISTORY) => (history.present ? step(history, null) : history);

/** Which of the two histories the next undo or redo is in. Steps that are too long ago to be kept are passed over. */
function nextStep(history: ScoreHistory, way: 'past' | 'future'): { step: Step; left: Step[] } | undefined {
  const { pencil } = history;
  if (!pencil) return history[way].length ? { step: 'score', left: [] } : undefined;
  const steps = way === 'past' ? pencil.done : pencil.undone;
  const has = (s: Step) => (s === 'pencil' || history[way].length > 0) && (s === 'score' || pencil[way].length > 0);
  const at = steps.findLastIndex(has);
  return at < 0 ? undefined : { step: steps[at], left: steps.slice(0, at) };
}

export const canUndo = (history = NO_HISTORY) => Boolean(nextStep(history, 'past'));
export const canRedo = (history = NO_HISTORY) => Boolean(nextStep(history, 'future'));

export function undo(history = NO_HISTORY): ScoreHistory {
  const next = nextStep(history, 'past');
  if (!next) return history;
  const pencil = history.pencil && {
    ...history.pencil,
    done: next.left,
    undone: [...history.pencil.undone, next.step],
  };
  if (next.step === 'score') return { ...back(history), ...(pencil && { pencil }) };
  return { ...(next.step === 'both' ? back(history) : history), pencil: back(pencil!) };
}

export function redo(history = NO_HISTORY): ScoreHistory {
  const next = nextStep(history, 'future');
  if (!next) return history;
  const pencil = history.pencil && { ...history.pencil, undone: next.left, done: [...history.pencil.done, next.step] };
  if (next.step === 'score') return { ...forward(history), ...(pencil && { pencil }) };
  return { ...(next.step === 'both' ? forward(history) : history), pencil: forward(pencil!) };
}

interface Versions<T> {
  past: T[];
  present: T;
  future: T[];
}

const back = <T, H extends Versions<T>>(history: H): H => ({
  ...history,
  past: history.past.slice(0, -1),
  present: history.past.at(-1)!,
  future: [history.present, ...history.future],
});

const forward = <T, H extends Versions<T>>(history: H): H => ({
  ...history,
  past: [...history.past, history.present],
  present: history.future[0],
  future: history.future.slice(1),
});

/** A new step forgets everything that was undone. */
function withStep(history: ScoreHistory, step: Step): ScoreHistory {
  const { pencil } = history;
  if (!pencil) return history;
  const done = [...pencil.done, step].slice(-2 * MOST_STEPS);
  return { ...history, future: [], pencil: { ...pencil, future: [], done, undone: [] } };
}

export function marksIn(history?: ScoreHistory): PencilMark[] {
  const { marks = [], present = [] } = history?.pencil ?? {};
  return present.flatMap((id) => marks.find((m) => m.id === id) ?? []);
}

/**
 * Keeps other marks than before. New ones have no number yet. `sameStep` is for more lines of the last mark, which undo
 * takes away together.
 */
export function recordMarks(history = NO_HISTORY, next: PencilMark[], sameStep = false): ScoreHistory {
  const before: PencilHistory = history.pencil ?? {
    marks: [],
    past: [],
    present: [],
    future: [],
    done: history.past.map(() => 'score'),
    undone: [],
  };
  const pencil = sameStep ? before : withStep({ ...history, pencil: before }, 'pencil').pencil!;
  return { ...history, future: [], pencil: { ...pencil, ...marksAfter(before, next, sameStep), future: [] } };
}

/** Numbers new marks, and keeps only those that some version still has. */
function marksAfter(before: PencilHistory, next: PencilMark[], sameStep = false) {
  let id = Math.max(0, ...before.marks.map((m) => m.id));
  const numbered = next.map((mark) => (mark.id ? mark : { ...mark, id: ++id }));
  const past = sameStep ? before.past : [...before.past, before.present].slice(-MOST_STEPS);
  const present = numbered.map((m) => m.id);
  const isUsed = new Set([...past.flat(), ...present]);
  const marks = [...before.marks, ...numbered.filter((m) => !before.marks.includes(m))].filter((m) => isUsed.has(m.id));
  return { marks, past, present };
}
