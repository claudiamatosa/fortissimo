import { LONGEST_SAVED, LONGEST_SHEET, MAX_SECONDS } from '@/core/audio/decode';
import { BRIGHTEST, VOLUMES, type Volumes, WARMEST } from '@/core/audio/sound';
import type { VoicePiece } from '@/core/recording/pieces';
import type { Take } from '@/core/recording/take';
import { barFinder, totalLength } from '@/core/score/bars';
import { INSTRUMENTS } from '@/core/score/instruments';
import { endOf } from '@/core/score/items';
import type { Offset, PencilColour, PencilMark, TimedPoint } from '@/core/score/marks';
import { LONGEST_MOVEMENT_TITLE } from '@/core/score/movements';
import type { PlacedNote } from '@/core/score/readMusicXml';
import { DIFFICULTIES, makeScore } from '@/core/score/score';
import { FASTEST, SLOWEST } from '@/core/score/tempo';
import type {
  Alter,
  BeatGrid,
  Finger,
  Grace,
  Key,
  Loudness,
  Mark,
  MeasureSign,
  Meter,
  Score,
  Span,
  SungNote,
  Tuplet,
  Violin,
  ViolinLine,
  ViolinString,
  WrittenNote,
  WrittenRest,
} from '@/core/score/types';
import type { OfViolin } from '@/core/score/violins';
import type { Endings } from './endings';
import type { PencilHistory, ScoreHistory, Step } from './history';
import type { Idea, KeptMusic } from './kept';
import { MOST_ENDINGS, MOST_IDEAS } from './limits';
import { isLink } from './link';
import { isShortEnough, RING } from './longest';
import { playable } from './piano';
import type { Accompaniment, Project } from './types';

export type Details = Omit<Project, 'id' | 'original' | 'backing'>;

const MOST_NOTES = 20_000;
/** Further than any song goes: hours of the shortest notes. */
const MOST_TICKS = 1e9;
const MOST_MEASURES = 3000;
const MOST_STEPS = 1000;
const MOST_MARKS = 5000;
const MOST_PIECES = 5000;
export const MOST_TAKES = 1000;
const MOST_LINES = 500;
const MOST_POINTS = 2000;
/** Further from a note than any page is wide, in staff line gaps. */
const FURTHEST = 1000;
const COLOURS: PencilColour[] = ['red', 'blue'];
const STEPS: Step[] = ['score', 'pencil', 'both'];
/** Grace notes before one note. */
const MOST_GRACES = 8;
const LONGEST_NAME = 500;
/** The shortest time between beats, in seconds. The work a score takes depends on how many fit in the song. */
const SHORTEST_BEAT = 0.01;

const MARKS: Mark[] = [
  'hold',
  'breath',
  'break',
  'staccato',
  'tenuto',
  'accent',
  'down-bow',
  'up-bow',
  'trill',
  'short-trill',
  'mordent',
  'turn',
  'tremolo',
  'pizz',
  'arco',
];
const LOUDNESSES: Loudness[] = ['pp', 'p', 'mp', 'mf', 'f', 'ff'];
const SPANS: Span[] = ['slur', 'crescendo', 'diminuendo'];
const FINGERS: Finger[] = [0, 1, 2, 3, 4];
const VIOLINS: Violin[] = [1, 2];
const STRINGS: ViolinString[] = ['G', 'D', 'A', 'E'];
const ALTERS: Alter[] = [-1, 0, 1];
const ACCOMPANIMENTS: Accompaniment[] = [
  'none',
  'original',
  'original-metronome',
  'backing',
  'backing-metronome',
  'metronome',
];
const SIGNS: MeasureSign[] = [
  'repeat-start',
  'repeat-end',
  'ending-1',
  'ending-2',
  'double-bar',
  'final-bar',
  'segno',
  'coda',
  'to-coda',
  'fine',
  'dc',
  'ds',
  'dc-al-fine',
  'dc-al-coda',
  'ds-al-fine',
  'ds-al-coda',
];

/**
 * Copies a song out of a file that anyone could have made. Throws unless every part is something the app could have
 * written, because a bad value would be saved with the song and break it on every visit.
 */
export function readDetails(value: unknown): Details {
  const song = record(value);
  const settings = record(song.settings);
  const beats = list(song.grid && record(song.grid).beats, MOST_NOTES, (beat) => number(beat, -60, 2 * MAX_SECONDS));
  check(beats.length > 1 && beats.every((beat, i) => i === 0 || beat - beats[i - 1] >= SHORTEST_BEAT), 'beats');
  const grid = {
    beats,
    beatsPerBar: whole(record(song.grid).beatsPerBar, 1, 16),
    bpm: number(record(song.grid).bpm, 1, 6000),
  };
  const melody = list(song.melody, MOST_NOTES, readSungNote);
  const sheet = song.sheet === undefined ? undefined : readSheet(song.sheet);
  check(melody.length > 0 || sheet !== undefined, 'melody');
  const isWritten = song.written === true && sheet !== undefined;
  // Undo can bring any version back, so each of them is checked too, in readPage.
  if (isWritten) check(isShortEnough(sheet), 'length');

  return {
    title: text(song.title),
    fileName: text(song.fileName),
    ...(song.composer !== undefined && { composer: text(song.composer) }),
    ...(song.link !== undefined && { link: link(song.link) }),
    ...(song.starter !== undefined && { starter: starter(song.starter) }),
    duration: number(song.duration, 0, sheet ? LONGEST_SHEET + RING : LONGEST_SAVED),
    melody,
    grid,
    settings: {
      difficulty: oneOf(DIFFICULTIES, settings.difficulty),
      accompaniment: oneOf(ACCOMPANIMENTS, settings.accompaniment),
      position: number(settings.position, 0, 10 * MAX_SECONDS),
      ...(settings.measure !== undefined && { measure: whole(settings.measure, 1, MOST_MEASURES) }),
      ...(settings.finished !== undefined && { finished: settings.finished === true }),
      ...(settings.followScore !== undefined && { followScore: settings.followScore === true }),
      ...(settings.speed !== undefined && { speed: number(settings.speed, SLOWEST, FASTEST) }),
      ...(settings.speeds !== undefined && { speeds: readSpeeds(settings.speeds) }),
      ...(settings.beatMarker !== undefined && { beatMarker: settings.beatMarker === true }),
      ...(settings.countIn !== undefined && { countIn: settings.countIn === true }),
      ...(settings.fingers !== undefined && {
        fingers: settings.fingers === 'unusual' ? 'unusual' : settings.fingers === true,
      }),
      ...(settings.fingerboard !== undefined && { fingerboard: settings.fingerboard === true }),
      ...(settings.pencil !== undefined && { pencil: settings.pencil === true }),
      ...(settings.hearNotes !== undefined && { hearNotes: settings.hearNotes === true }),
      ...(settings.voice !== undefined && { voice: settings.voice === true }),
      ...(settings.voiceLine !== undefined && { voiceLine: settings.voiceLine === true }),
      ...(settings.violin !== undefined && { violin: oneOf(VIOLINS, settings.violin) }),
      ...(settings.onlyOpen !== undefined && { onlyOpen: settings.onlyOpen === true }),
      ...(settings.hearOther !== undefined && { hearOther: settings.hearOther === true }),
      ...(settings.muted !== undefined && {
        muted: list(settings.muted, VIOLINS.length, (violin) => oneOf(VIOLINS, violin)),
      }),
      ...(settings.volumes !== undefined && { volumes: readVolumes(settings.volumes) }),
      ...(settings.tone !== undefined && { tone: whole(settings.tone, WARMEST, BRIGHTEST) }),
    },
    ...(sheet && { sheet }),
    ...(song.piano !== undefined && { piano: readPiano(song.piano, grid) }),
    ...(isWritten && { written: true }),
    ...(song.takes !== undefined && { takes: readTakes(song.takes) }),
    ...readEdits(song.edits, (difficulty) => {
      const score = sheet ?? makeScore(melody, grid, difficulty);
      check(score.measures <= MOST_MEASURES, 'measures');
      return { ...score, isWritten };
    }),
  };
}

/** How fast each movement is practised, by the measure it starts at. */
function readSpeeds(value: unknown): Record<number, number> {
  const speeds = Object.entries(record(value));
  check(speeds.length <= MOST_MEASURES, 'speeds');
  return Object.fromEntries(
    speeds.map(([measure, speed]) => [whole(Number(measure), 0, MOST_MEASURES), number(speed, SLOWEST, FASTEST)]),
  );
}

function readVolumes(value: unknown): Partial<Volumes> {
  const volumes = record(value);
  const known = (Object.keys(VOLUMES) as (keyof Volumes)[]).filter((sound) => volumes[sound] !== undefined);
  return Object.fromEntries(known.map((sound) => [sound, whole(volumes[sound], 0, 100)]));
}

/** The violin part of a song from sheet music, which the app read from a file and will draw and play. */
export function readSheet(value: unknown): Score {
  const sheet = record(value);
  const measures = whole(sheet.measures, 1, MOST_MEASURES);
  const meters = readMeters(sheet.meters, measures);
  const bars = { meters, measures };
  return {
    ...readLine(sheet, bars),
    ...(sheet.signs !== undefined && { signs: readSigns(sheet.signs) }),
    key: readKey(sheet.key),
    meters,
    bpm: number(sheet.bpm, 1, 6000),
    measures,
    // The first one is always open in what is kept.
    ...(sheet.other !== undefined && { other: { violin: 2 as const, ...readLine(sheet.other, bars) } }),
    ...readMovements(sheet.movements, measures),
  };
}

/** The movements of a piece. A list that doesn't make sense is left out, as the music is fine without it. */
function readMovements(value: unknown, measures: number): Pick<Score, 'movements'> {
  if (value === undefined) return {};
  try {
    const movements = list(value, measures, (item) => {
      const movement = record(item);
      const title =
        movement.title === undefined ? undefined : text(movement.title).trim().slice(0, LONGEST_MOVEMENT_TITLE);
      return {
        measure: whole(movement.measure, 0, measures - 1),
        ...(title && { title }),
        ...(movement.key !== undefined && { key: readKey(movement.key) }),
        ...(movement.bpm !== undefined && { bpm: number(movement.bpm, 20, 400) }),
      };
    });
    check(
      movements.every((m, i) => i === 0 || m.measure > movements[i - 1].measure),
      'movement order',
    );
    return movements.length ? { movements } : {};
  } catch {
    return {};
  }
}

/** The notes of one violin, which have to fit the measures. */
function readLine(value: unknown, bars: Pick<Score, 'meters' | 'measures'>): ViolinLine {
  const line = record(value);
  const length = totalLength(bars);
  const notes = list(line.notes, MOST_NOTES, (note) => readNote(note, length));
  const rests = line.rests === undefined ? undefined : list(line.rests, MOST_NOTES, (rest) => readPlace(rest, length));
  checkSpacing([...notes, ...(rests ?? [])]);
  return {
    notes,
    ...(rests && { rests }),
    ...(line.tuplets !== undefined && { tuplets: readTuplets(line.tuplets, bars) }),
  };
}

const BEAT_TYPES = [1, 2, 4, 8, 16, 32] as const;

/** Time signatures, sorted, the first at the first measure. */
function readMeters(value: unknown, measures: number): Meter[] {
  const meters = list(value, MOST_MEASURES, (item) => {
    const meter = record(item);
    return {
      measure: whole(meter.measure, 0, measures - 1),
      beats: whole(meter.beats, 1, 32),
      beatType: oneOf(BEAT_TYPES, meter.beatType),
    };
  });
  check(meters[0]?.measure === 0, 'first meter');
  check(
    meters.every((m, i) => i === 0 || m.measure > meters[i - 1].measure),
    'meter order',
  );
  return meters;
}

/** Tuplets in order, each inside one bar, with a sensible ratio. */
function readTuplets(value: unknown, bars: Pick<Score, 'meters' | 'measures'>): Tuplet[] {
  const length = totalLength(bars);
  const measureAt = barFinder(bars);
  const tuplets = list(value, MOST_NOTES, (item) => {
    const tuplet = record(item);
    const start = whole(tuplet.start, 0, length - 1);
    const end = whole(tuplet.end, start + 1, length);
    check(measureAt(start) === measureAt(end - 1), 'tuplet across a bar line');
    return { start, end, actual: whole(tuplet.actual, 2, 16), normal: whole(tuplet.normal, 1, 16) };
  });
  check(
    tuplets.every((t, i) => i === 0 || t.start >= tuplets[i - 1].end),
    'tuplet order',
  );
  return tuplets;
}

function readKey(value: unknown): Key {
  const key = record(value);
  return {
    tonic: whole(key.tonic, 0, 11),
    minor: oneOf([true, false], key.minor),
    fifths: whole(key.fifths, -7, 7),
    scale: list(key.scale, 12, (pitch) => whole(pitch, 0, 11)),
  };
}

/** Notes and rests may touch but never overlap. */
function checkSpacing(places: { start: number; length: number }[]) {
  const items = [...places].sort((a, b) => a.start - b.start);
  check(
    items.every((item, i) => i === 0 || item.start >= endOf(items[i - 1])),
    'overlap',
  );
}

function readSungNote(value: unknown): SungNote {
  const note = record(value);
  const start = number(note.start, -1, MAX_SECONDS + 1);
  return { start, end: number(note.end, start, MAX_SECONDS + 60), midi: whole(note.midi, 0, 127) };
}

/** `isWritten` is for songs where each version has measures of its own. */
type Bars = Pick<Score, 'meters' | 'measures'> & { isWritten: boolean };

function readEdits(value: unknown, barsAt: (difficulty: (typeof DIFFICULTIES)[number]) => Bars) {
  // Every difficulty can be chosen later, so each must give a score of a reasonable size.
  const bars = new Map(DIFFICULTIES.map((difficulty) => [difficulty, barsAt(difficulty)]));
  if (value === undefined) return {};
  const edits: Details['edits'] = {};
  for (const [key, history] of Object.entries(record(value))) {
    const difficulty = oneOf(DIFFICULTIES, key);
    edits[difficulty] = readHistory(history, bars.get(difficulty)!);
  }
  return { edits };
}

function readHistory(value: unknown, { isWritten, ...first }: Bars): ScoreHistory {
  /** The longest version, as pencil marks from any of them are kept together. */
  let longest = totalLength(first);
  const history = record(value);
  const readVersion = (version: unknown) => {
    if (version === null) return null;
    const { notes, rests, signs, tuplets, changes, second, movements, ...page } = record(version);
    const own = isWritten ? readPage(page) : readComposed(page, first);
    const bars = { ...first, ...own };
    // An empty list says that the movements the piece came with were joined.
    const isNone = Array.isArray(movements) && movements.length === 0;
    const parts = isNone ? { movements: [] } : readMovements(movements, bars.measures);
    // Slow movements make a song longer.
    if (isWritten) check(isShortEnough({ bpm: 1, ...bars, ...parts }), 'length');
    const length = totalLength(bars);
    longest = Math.max(longest, length);
    return {
      ...own,
      ...readLine({ notes, rests, tuplets }, bars),
      ...(second !== undefined && { second: readLine(second, bars) }),
      ...(signs !== undefined && { signs: readSigns(signs) }),
      ...parts,
      changes: whole(changes, 0, 1e9),
    };
  };
  const versions = {
    past: list(history.past, MOST_STEPS, readVersion),
    present: readVersion(history.present),
    future: list(history.future, MOST_STEPS, readVersion),
  };
  return {
    ...versions,
    ...(history.pencil !== undefined && { pencil: readPencil(history.pencil, longest) }),
  };
}

/** In order and one after another for each violin, so that working out the sound never takes longer than the song. */
function readPieces(value: unknown, total: number): VoicePiece[] {
  const end = { 1: 0, 2: 0 };
  return list(value, MOST_PIECES, (item) => {
    const piece = record(item);
    const of = readViolin(piece.violin);
    const violin = of.violin ?? 1;
    const at = whole(piece.at, end[violin], total - 1);
    const length = whole(piece.length, 1, total - at);
    end[violin] = at + length;
    return { take: takeId(piece.take), at, from: whole(piece.from, 0, 1e9), length, ...of };
  });
}

/** The name of a piece in the catalogue. It may be one that only a later version has. */
function starter(value: unknown): string {
  check(typeof value === 'string' && /^[a-z0-9-]{1,60}$/.test(value), 'starter');
  return value;
}

/** The notes of a piano part, which the backing is made from each time the song opens. */
function readPiano(value: unknown, grid: BeatGrid): PlacedNote[] {
  const piano = list(value, MOST_NOTES, (item) => {
    const note = record(item);
    return {
      start: whole(note.start, 0, MOST_TICKS),
      length: whole(note.length, 1, MOST_TICKS),
      midi: whole(note.midi, 21, 108),
      ...(note.instrument !== undefined && { instrument: oneOf(INSTRUMENTS, note.instrument) }),
    };
  });
  // Making its sound takes as long as the notes sound, so a file can't ask for hours of it.
  const played = playable(piano, grid);
  check(played !== undefined, 'piano');
  return played;
}

/** Only said for the second one. */
const readViolin = (violin: unknown): OfViolin => (violin === undefined ? {} : { violin: oneOf([2 as const], violin) });

function readEndings(value: unknown, measures: number): Endings {
  const endings = record(value);
  const measure = whole(endings.measure, 0, measures);
  const chosen = whole(endings.chosen, 1, 1e9);
  const found = list(endings.list, MOST_ENDINGS, (item) => {
    const ending = record(item);
    const id = whole(ending.id, 1, 1e9);
    check((ending.kept === undefined) === (id === chosen), 'ending without music');
    return {
      id,
      ...(ending.name !== undefined && { name: text(ending.name) }),
      ...(ending.kept !== undefined && { kept: readKept(ending.kept) }),
    };
  });
  check(found.length > 1 && found.some((e) => e.id === chosen), 'endings');
  check(new Set(found.map((e) => e.id)).size === found.length, 'two endings with one number');
  return { measure, chosen, list: found };
}

function readIdeas(value: unknown): Idea[] {
  const ideas = list(value, MOST_IDEAS, (item) => {
    const idea = record(item);
    return {
      id: whole(idea.id, 1, 1e9),
      ...(idea.name !== undefined && { name: text(idea.name) }),
      kept: readKept(idea.kept),
    };
  });
  check(new Set(ideas.map((idea) => idea.id)).size === ideas.length, 'two ideas with one number');
  return ideas;
}

/** Whether it still fits into the song, where the tempo can change, is checked when it is put there. */
function readKept(value: unknown): KeptMusic {
  const kept = record(value);
  const score = readSheet(kept.score);
  check(isShortEnough(score), 'length');
  const length = totalLength(score);
  return {
    score,
    ...(kept.pieces !== undefined && { pieces: readPieces(kept.pieces, length) }),
    ...(kept.marks !== undefined && {
      // They get a number of their own once they are in the score.
      marks: list(kept.marks, MOST_MARKS, (mark) => readMark(mark, length, 0)),
    }),
  };
}

/** What can be composed in an imported song, which keeps the measures, time signatures and tempo it came with. */
function readComposed(
  page: Record<string, unknown>,
  bars: Pick<Score, 'meters' | 'measures'>,
): Partial<Pick<Score, 'key'>> & { pieces?: VoicePiece[]; ideas?: Idea[] } {
  return {
    ...(page.key !== undefined && { key: readKey(page.key) }),
    ...(page.pieces !== undefined && { pieces: readPieces(page.pieces, totalLength(bars)) }),
    ...(page.ideas !== undefined && { ideas: readIdeas(page.ideas) }),
  };
}

/** What only songs written here can change. */
function readPage(
  page: Record<string, unknown>,
): Pick<Score, 'measures' | 'meters' | 'key' | 'bpm'> & { pieces?: VoicePiece[]; endings?: Endings; ideas?: Idea[] } {
  const measures = whole(page.measures, 1, MOST_MEASURES);
  const own = {
    measures,
    meters: readMeters(page.meters, measures),
    key: readKey(page.key),
    bpm: number(page.bpm, 1, 6000),
  };
  return {
    ...own,
    ...(page.pieces !== undefined && { pieces: readPieces(page.pieces, totalLength(own)) }),
    ...(page.endings !== undefined && { endings: readEndings(page.endings, own.measures) }),
    ...(page.ideas !== undefined && { ideas: readIdeas(page.ideas) }),
  };
}

/** Also the name of a file, so nothing but letters, numbers and dashes. */
export const TAKE_ID = /^[\w-]{1,40}$/;
const takeId = (id: unknown) => {
  check(typeof id === 'string' && TAKE_ID.test(id), 'name of a recording');
  return id;
};

function readTakes(value: unknown): Take[] {
  const takes = list(value, MOST_TAKES, (item) => {
    const take = record(item);
    return {
      id: takeId(take.id),
      start: whole(take.start, 0, 1e9),
      bpm: number(take.bpm, 1, 6000),
      lead: number(take.lead, 0, MAX_SECONDS),
      notes: list(take.notes, MOST_NOTES, readSungNote),
    };
  });
  check(new Set(takes.map((t) => t.id)).size === takes.length, 'two recordings with one name');
  return takes;
}

/** What was written with the pencil. Versions may only list marks that are there. */
function readPencil(value: unknown, length: number): PencilHistory {
  const pencil = record(value);
  const marks = list(pencil.marks, MOST_MARKS, (mark) => readMark(mark, length));
  const ids = new Set(marks.map((m) => m.id));
  check(ids.size === marks.length, 'number of a mark');
  const readIds = (version: unknown) =>
    list(version, MOST_MARKS, (id) => {
      check(ids.has(id as number), 'mark');
      return id as number;
    });
  const readSteps = (steps: unknown) => list(steps, 2 * MOST_STEPS, (step) => oneOf(STEPS, step));
  return {
    marks,
    past: list(pencil.past, MOST_STEPS, readIds),
    present: readIds(pencil.present),
    future: list(pencil.future, MOST_STEPS, readIds),
    done: readSteps(pencil.done),
    undone: readSteps(pencil.undone),
  };
}

function readMark(value: unknown, length: number, firstId = 1): PencilMark {
  const mark = record(value);
  const own = { id: whole(mark.id, firstId, 1e9), colour: oneOf(COLOURS, mark.colour), ...readViolin(mark.violin) };
  const away = (distance: unknown) => number(distance, -FURTHEST, FURTHEST);
  const at = (position: unknown) => whole(position, 0, length);
  const readOffset = (offset: unknown): Offset => {
    const [right, down, ...more] = list(offset, 2, away);
    check(down !== undefined && !more.length, 'point');
    return [right, down];
  };
  const readLines = <T>(readPoint: (point: unknown) => T) =>
    list(mark.lines, MOST_LINES, (line) => {
      const points = list(line, MOST_POINTS, readPoint);
      check(points.length > 0, 'line');
      return points;
    });
  switch (mark.kind) {
    case 'over':
      return {
        ...own,
        kind: 'over',
        lines: readLines((point): TimedPoint => {
          const [time, height, right] = list(point, 3, (n) => n);
          return [at(time), away(height), away(right)];
        }),
      };
    case 'beside':
      return { ...own, kind: 'beside', at: at(mark.at), lines: readLines(readOffset) };
    default:
      check(mark.kind === 'words', 'kind of mark');
      return { ...own, kind: 'words', at: at(mark.at), by: readOffset(mark.by), text: text(mark.text) };
  }
}

function readPlace(value: unknown, length: number): WrittenRest {
  const item = record(value);
  const place = { start: whole(item.start, 0, length), length: whole(item.length, 1, length) };
  check(endOf(place) <= length, 'place');
  return {
    ...place,
    ...(item.marks !== undefined && { marks: list(item.marks, MARKS.length, (mark) => oneOf(MARKS, mark)) }),
  };
}

function readNote(value: unknown, length: number): WrittenNote {
  const { midi, alter, tied, finger, string, loudness, spans, graces } = record(value);
  return {
    ...readPlace(value, length),
    midi: whole(midi, 0, 127),
    ...(graces !== undefined && { graces: list(graces, MOST_GRACES, readGrace) }),
    ...(alter !== undefined && { alter: oneOf(ALTERS, alter) }),
    ...(tied !== undefined && { tied: tied === true }),
    ...(finger !== undefined && { finger: oneOf(FINGERS, finger) }),
    ...(string !== undefined && { string: oneOf(STRINGS, string) }),
    ...(loudness !== undefined && { loudness: oneOf(LOUDNESSES, loudness) }),
    ...(spans !== undefined && {
      spans: Object.fromEntries(
        Object.entries(record(spans)).map(([span, end]) => [oneOf(SPANS, span), whole(end, 0, length)]),
      ),
    }),
  };
}

function readGrace(value: unknown): Grace {
  const { midi, alter, slash, slur } = record(value);
  return {
    midi: whole(midi, 0, 127),
    ...(alter !== undefined && { alter: oneOf(ALTERS, alter) }),
    ...(slash !== undefined && { slash: slash === true }),
    ...(slur !== undefined && { slur: slur === true }),
  };
}

const readSigns = (value: unknown) =>
  Object.fromEntries(
    Object.entries(record(value)).map(([measure, signs]) => [
      whole(Number(measure), 0, MOST_MEASURES),
      list(signs, SIGNS.length, (sign) => oneOf(SIGNS, sign)),
    ]),
  );

function check(isRight: boolean, what: string): asserts isRight {
  if (!isRight) throw new Error(`Unexpected ${what}`);
}

function record(value: unknown) {
  check(typeof value === 'object' && value !== null && !Array.isArray(value), 'value in place of an object');
  return value as Record<string, unknown>;
}

function list<T>(value: unknown, most: number, read: (item: unknown) => T): T[] {
  check(Array.isArray(value) && value.length <= most, 'list');
  return value.map(read);
}

function number(value: unknown, least: number, most: number) {
  check(typeof value === 'number' && value >= least && value <= most, 'number');
  return value;
}

function whole(value: unknown, least: number, most: number) {
  check(Number.isInteger(value), 'number');
  return number(value, least, most);
}

function link(value: unknown) {
  check(isLink(value), 'link');
  return value;
}

function text(value: unknown) {
  check(typeof value === 'string', 'text');
  return value.slice(0, LONGEST_NAME);
}

function oneOf<T>(choices: readonly T[], value: unknown) {
  check(choices.includes(value as T), 'choice');
  return value as T;
}
