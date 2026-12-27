import { totalLength } from '@claudiamatosa/fortissimo-core/score/bars';
import { expect, test } from 'vitest';
import { sampleProject, sheetProject } from '@/test/projects';
import { EMPTY_SCORE, newSong } from './newSong';
import { readDetails } from './readDetails';

const {
  id: _,
  original: _o,
  backing: _b,
  ...details
} = sampleProject({
  settings: {
    difficulty: 'Expert',
    accompaniment: 'metronome',
    position: 12.5,
    followScore: true,
    speed: 0.75,
    beatMarker: false,
    fingers: 'unusual',
    fingerboard: false,
    pencil: false,
    volumes: { violin: 55 },
    tone: -2,
  },
  edits: {
    Expert: {
      past: [null],
      present: {
        notes: [
          {
            start: 0,
            length: 960,
            midi: 64,
            alter: -1,
            tied: true,
            marks: ['hold', 'up-bow'],
            finger: 0,
            string: 'D',
            loudness: 'mf',
            spans: { slur: 960 },
          },
          { start: 960, length: 960, midi: 64 },
        ],
        rests: [{ start: 1920, length: 1920, marks: ['break'] }],
        signs: { 0: ['repeat-end', 'fine'] },
        changes: 3,
      },
      future: [],
      pencil: {
        marks: [
          {
            id: 1,
            colour: 'red',
            kind: 'over',
            lines: [
              [
                [0, 1.5, -2],
                [960, 3, 0],
              ],
            ],
          },
          {
            id: 2,
            colour: 'blue',
            kind: 'beside',
            at: 960,
            lines: [
              [
                [0, 7],
                [2.5, 8],
              ],
            ],
          },
          { id: 3, colour: 'blue', kind: 'words', at: 0, by: [0, 7], text: 'light bow here' },
        ],
        past: [[], [1]],
        present: [1, 2],
        future: [[1, 2, 3]],
        done: ['pencil', 'score', 'pencil'],
        undone: ['pencil'],
      },
    },
  },
});
/** As it would arrive from a file, with one part replaced. */
const changed = (path: string, value: unknown) => {
  const copy = JSON.parse(JSON.stringify(details));
  const keys = path.split('.');
  const last = keys.pop()!;
  keys.reduce((at, key) => at[key], copy)[last] = value;
  return copy;
};
const MARK = 'edits.Expert.pencil.marks';
const NOTE = 'edits.Expert.present.notes.0';

const page = {
  notes: [{ start: 20 * 960, length: 960, midi: 64 }],
  measures: 6,
  meters: [{ measure: 0, beats: 4, beatType: 4 }],
  key: { tonic: 0, minor: false, fifths: 0, scale: [0, 2, 4, 5, 7, 9, 11] },
  bpm: 84,
  changes: 1,
};
const written = (over: Record<string, unknown> = {}, isWritten = true) => ({
  ...JSON.parse(JSON.stringify(newSong('New song'))),
  ...(!isWritten && { written: undefined }),
  edits: { Beginner: { past: [null], present: { ...page, ...over }, future: [] } },
});

test('checks each version of a written song against its own measures', () => {
  expect(readDetails(written()).edits!.Beginner!.present).toEqual(page);
  expect(() => readDetails(written({ measures: 4 }))).toThrow();
  expect(() => readDetails(written({ bpm: 'fast' }))).toThrow();
  expect(() => readDetails(written({ key: undefined }))).toThrow();
  // Other songs have the measures they came with.
  expect(() => readDetails(written({}, false))).toThrow();
});

test('keeps everything a real song has', () => {
  expect(readDetails(JSON.parse(JSON.stringify(details)))).toEqual(details);
});

test('reads finger numbers on every note, none, or only on unusual strings, and drops strings and note names', () => {
  const read = (more: object) => readDetails({ ...details, settings: { ...details.settings, ...more } }).settings;
  expect(read({ fingers: true }).fingers).toBe(true);
  expect(read({ fingers: false }).fingers).toBe(false);
  expect(read({ fingers: 'unusual' }).fingers).toBe('unusual');
  expect(read({ fingers: 'some' }).fingers).toBe(false);
  expect(read({ strings: true, noteNames: true })).not.toHaveProperty('strings');
  expect(read({ strings: true, noteNames: true })).not.toHaveProperty('noteNames');
});

test('opens songs that were never edited', () => {
  expect(readDetails({ ...details, edits: undefined }).edits).toBeUndefined();
  const {
    followScore: _f,
    speed: _s,
    beatMarker: _m,
    fingers: _n,
    pencil: _p,
    volumes: _v,
    tone: _t,
    ...settings
  } = details.settings;
  expect(readDetails({ ...details, settings }).settings).toEqual(settings);
});

test('leaves out anything it does not know', () => {
  expect(readDetails(changed('extra', 1))).not.toHaveProperty('extra');
  const { volumes } = readDetails(changed('settings.volumes', { metronome: 0, drums: 50 })).settings;
  expect(volumes).toEqual({ metronome: 0 });
});

test('shortens endless names', () => {
  expect(readDetails(changed('title', 'a'.repeat(5000))).title).toHaveLength(500);
});

test.each([
  ['nothing', null],
  ['a list', []],
  ['no title', changed('title', undefined)],
  ['a title that is not text', changed('title', { toString: 1 })],
  ['no melody', changed('melody', [])],
  ['too many notes', changed('melody', new Array(20_001).fill(details.melody[0]))],
  ['a note without a pitch', changed('melody.0.midi', null)],
  ['a note that ends before it starts', changed('melody.0.end', -1)],
  ['an endless song', changed('duration', 1e9)],
  ['one beat', changed('grid.beats', [0])],
  ['beats that go backwards', changed('grid.beats', [0, 2, 1])],
  ['beats so close that the score would never end', changed('grid.beats', [0, 1e-9])],
  ['beats so close that counting them would never end', changed('grid.beats', [0, 1e-300])],
  [
    'a note far beyond the last beat',
    { ...changed('grid.beats', [0, 0.01]), melody: [{ start: 400, end: 401, midi: 60 }], edits: undefined },
  ],
  ['a bar of no beats', changed('grid.beatsPerBar', 0)],
  ['part of a beat in a bar', changed('grid.beatsPerBar', 3.5)],
  ['no speed', changed('grid.bpm', 0)],
  ['an unknown difficulty', changed('settings.difficulty', 'constructor')],
  ['a speed too slow to play', changed('settings.speed', 0.01)],
  ['a speed that is no number', changed('settings.speed', 'fast')],
  ['a volume that is too loud', changed('settings.volumes.violin', 500)],
  ['a volume below silence', changed('settings.volumes.recording', -1)],
  ['part of a percent', changed('settings.volumes.metronome', 52.5)],
  ['a volume that is no number', changed('settings.volumes.violin', 'loud')],
  ['a list of volumes', changed('settings.volumes', [50])],
  ['a tone that is too bright', changed('settings.tone', 99)],
  ['part of a step in tone', changed('settings.tone', 0.5)],
  ['an unknown accompaniment', changed('settings.accompaniment', 'drums')],
  ['edits to an unknown difficulty', changed('edits.Easy', { past: [], present: null, future: [] })],
  ['a history that is not a list', changed('edits.Expert.past', 'x')],
  ['a history that is too long', changed('edits.Expert.past', new Array(1001).fill(null))],
  ['a note between positions', changed(`${NOTE}.start`, 0.5)],
  ['a note of no length', changed(`${NOTE}.length`, 0)],
  ['a note after the last measure', changed(`${NOTE}.start`, 10_000 * 240)],
  ['notes on top of each other', changed('edits.Expert.present.notes.1.start', 2 * 240)],
  ['a rest on top of a note', changed('edits.Expert.present.rests.0.start', 6 * 240)],
  ['code in place of a loudness', changed(`${NOTE}.loudness`, 'f/><script>')],
  ['an unknown mark', changed(`${NOTE}.marks`, ['<b>'])],
  ['an unknown finger', changed(`${NOTE}.finger`, 9)],
  ['an unknown string', changed(`${NOTE}.string`, 'C')],
  ['an unknown line', changed(`${NOTE}.spans`, { '"><script>': 4 })],
  ['a line that ends nowhere', changed(`${NOTE}.spans`, { slur: 1e12 })],
  ['signs on no measure', changed('edits.Expert.present.signs', { x: ['fine'] })],
  ['a mark in another colour', changed(`${MARK}.0.colour`, 'url(evil)')],
  ['an unknown kind of mark', changed(`${MARK}.0.kind`, 'picture')],
  ['two marks with one number', changed(`${MARK}.1.id`, 1)],
  ['a mark after the end', changed(`${MARK}.1.at`, 1e9)],
  ['a point far off the page', changed(`${MARK}.1.lines.0.0`, [1e6, 0])],
  ['a point with no height', changed(`${MARK}.1.lines.0.0`, [1])],
  ['a line without points', changed(`${MARK}.1.lines.0`, [])],
  ['words that are not text', changed(`${MARK}.2.text`, { html: '<b>' })],
  ['a version with a mark that is not there', changed('edits.Expert.pencil.present', [9])],
  ['an unknown step', changed('edits.Expert.pencil.done', ['eval'])],
  ['an unknown sign', changed('edits.Expert.present.signs', { 0: ['stop'] })],
])('refuses a song with %s', (_, value) => {
  expect(() => readDetails(value)).toThrow();
});

const { id: _s, original: _so, backing: _sb, ...sheetDetails } = sheetProject();
const roundTrip = (value: unknown) => JSON.parse(JSON.stringify(value));

test('keeps a sheet music song', () => {
  expect(readDetails(roundTrip(sheetDetails))).toEqual(sheetDetails);
});

test('keeps what was composed in an imported song, and the timing it came with', () => {
  const take = { id: 'a-1', start: 0, bpm: 84, lead: 0.5, notes: [{ start: 0, end: 1, midi: 62 }] };
  const key = { tonic: 2, minor: false, fifths: 2, scale: [2, 4, 6, 7, 9, 11, 1] };
  const second = { notes: [{ start: 0, length: 960, midi: 69 }] };
  const idea = { id: 1, kept: { score: newSong('').sheet } };
  const { notes, rests } = sheetDetails.sheet!;
  const present = { notes, rests, key, second, pieces: [{ take: 'a-1', at: 0, from: 0, length: 960 }], ideas: [idea] };
  const composed = roundTrip({
    ...sheetDetails,
    takes: [take],
    edits: {
      Beginner: { past: [null], present: { ...present, changes: 1, measures: 99, bpm: 1, endings: {} }, future: [] },
    },
  });
  const read = readDetails(composed);
  expect(read.takes).toEqual([take]);
  expect(read.edits!.Beginner!.present).toEqual(roundTrip({ ...present, changes: 1 }));
  expect(() => readDetails({ ...composed, takes: [{ ...take, id: '../evil' }] })).toThrow();
});

test('keeps the movements of a piece, with their titles and keys', () => {
  const sheet = sheetDetails.sheet!;
  const g = { tonic: 7, minor: false, fifths: 1, scale: [7, 9, 11, 0, 2, 4, 6] };
  const movements = [
    { measure: 0, title: 'I. Allegro' },
    { measure: 2, title: '  II. Andante  ', key: g },
    { measure: 3 },
  ];
  const read = readDetails(roundTrip({ ...sheetDetails, sheet: { ...sheet, movements } }));
  expect(read.sheet!.movements).toEqual([
    { measure: 0, title: 'I. Allegro' },
    { measure: 2, title: 'II. Andante', key: g },
    { measure: 3 },
  ]);
  const long = readDetails(
    roundTrip({ ...sheetDetails, sheet: { ...sheet, movements: [{ measure: 0, title: 'x'.repeat(200) }] } }),
  );
  expect(long.sheet!.movements![0].title).toHaveLength(80);
});

test.each([
  ['a measure past the end', [{ measure: 0 }, { measure: 9999 }]],
  ['two at one measure', [{ measure: 1 }, { measure: 1 }]],
  ['measures out of order', [{ measure: 2 }, { measure: 1 }]],
  ['a key that isn’t one', [{ measure: 0 }, { measure: 1, key: { tonic: 12 } }]],
  ['a title that isn’t text', [{ measure: 0, title: 3 }]],
  ['something that isn’t a list', 'I, II'],
])('drops movements with %s, and still opens the song', (_, movements) => {
  const read = readDetails(roundTrip({ ...sheetDetails, sheet: { ...sheetDetails.sheet!, movements } }));
  expect(read.sheet!.movements).toBeUndefined();
  expect(read.sheet!.notes).toEqual(sheetDetails.sheet!.notes);
});

test('refuses a sheet that could break the song', () => {
  const sheet = sheetDetails.sheet!;
  const last = totalLength(sheet);
  const broken = [
    { ...sheet, notes: [{ start: last, length: 960, midi: 60 }] },
    {
      ...sheet,
      notes: [
        { start: 0, length: 1920, midi: 60 },
        { start: 960, length: 960, midi: 62 },
      ],
    },
    { ...sheet, key: { ...sheet.key, tonic: 12 } },
    { ...sheet, meters: [{ measure: 0, beats: 0, beatType: 4 }] },
    { ...sheet, meters: [{ measure: 0, beats: 4, beatType: 3 }] },
    { ...sheet, meters: [{ measure: 1, beats: 4, beatType: 4 }] },
    { ...sheet, measures: 3001 },
    { ...sheet, bpm: 0 },
  ];
  for (const bad of broken) expect(() => readDetails(roundTrip({ ...sheetDetails, sheet: bad }))).toThrow();
});

test('keeps tuplets and grace notes', () => {
  const sheet = sheetDetails.sheet!;
  const notes = [
    { start: 0, length: 320, midi: 67, graces: [{ midi: 69, alter: 1, slash: true, slur: true }] },
    { start: 320, length: 320, midi: 69 },
    { start: 640, length: 320, midi: 71 },
  ];
  const tuplets = [{ start: 0, end: 960, actual: 3, normal: 2 }];
  const song = { ...sheetDetails, sheet: { ...sheet, notes, tuplets } };
  expect(readDetails(roundTrip(song)).sheet).toEqual(song.sheet);
  const edits = { Beginner: { past: [], present: { notes, tuplets, changes: 1 }, future: [] } };
  expect(readDetails(roundTrip({ ...song, edits })).edits).toEqual(edits);
});

test('refuses tuplets and grace notes that could break the song', () => {
  const sheet = sheetDetails.sheet!;
  const tuplet = { start: 0, end: 960, actual: 3, normal: 2 };
  const broken = [
    { ...sheet, tuplets: [{ ...tuplet, end: 0 }] },
    { ...sheet, tuplets: [{ ...tuplet, actual: 1 }] },
    { ...sheet, tuplets: [{ ...tuplet, normal: 17 }] },
    { ...sheet, tuplets: [{ ...tuplet, end: 4800 }] },
    { ...sheet, tuplets: [tuplet, { ...tuplet, start: 480, end: 1440 }] },
    { ...sheet, notes: [{ start: 0, length: 960, midi: 60, graces: [{ midi: 128 }] }] },
    { ...sheet, notes: [{ start: 0, length: 960, midi: 60, graces: Array(9).fill({ midi: 60 }) }] },
    { ...sheet, notes: [{ start: 0, length: 960, midi: 60, graces: [{ midi: 60, alter: 2 }] }] },
  ];
  for (const bad of broken) expect(() => readDetails(roundTrip({ ...sheetDetails, sheet: bad }))).toThrow();
});

test('refuses a song with no melody and no sheet', () => {
  const { sheet: _, ...noSheet } = sheetDetails;
  expect(() => readDetails(roundTrip(noSheet))).toThrow();
});

test('drops the count of left-out notes from songs saved before rhythms were exact', () => {
  const { id: _, original: __, backing: ___, ...details } = sheetProject();
  expect(readDetails(roundTrip({ ...details, shortNotes: 2 }))).not.toHaveProperty('shortNotes');
});

test('checks many tuplets quickly, even when every bar changes time signature', () => {
  const sheet = sheetDetails.sheet!;
  const meters = Array.from({ length: 3000 }, (_, i) => ({ measure: i, beats: 2 + (i % 2), beatType: 4 as const }));
  const bars = { ...sheet, meters, measures: 3000, notes: [] };
  const end = totalLength(bars);
  // Near the end, where finding the bar takes longest.
  const tuplets = Array.from({ length: 20_000 }, (_, i) => {
    const start = end - 240 * (20_000 - i);
    return { start, end: start + 1, actual: 3, normal: 2 };
  });
  const started = performance.now();
  readDetails(roundTrip({ ...sheetDetails, sheet: { ...bars, tuplets } }));
  expect(performance.now() - started).toBeLessThan(300);
});

test('keeps the composer and the place someone stopped at, and checks both', () => {
  const settings = { ...sheetDetails.settings, measure: 9, finished: true };
  const read = readDetails(roundTrip({ ...sheetDetails, composer: 'L. van Beethoven', settings }));
  expect(read).toMatchObject({ composer: 'L. van Beethoven', settings: { measure: 9, finished: true } });
  for (const bad of [
    { composer: 7 },
    { settings: { ...settings, measure: 0 } },
    { settings: { ...settings, measure: 1.5 } },
  ])
    expect(() => readDetails(roundTrip({ ...sheetDetails, ...bad }))).toThrow();
});

test('keeps the piece that a song was made from, even one that this version doesn’t have', () => {
  const song = (starter: unknown) => readDetails(roundTrip({ ...sheetDetails, starter }));
  expect(song('ode-to-joy')).toMatchObject({ starter: 'ode-to-joy' });
  expect(song('a-later-piece')).toMatchObject({ starter: 'a-later-piece' });
  expect(readDetails(roundTrip(sheetDetails))).not.toHaveProperty('starter');
  for (const bad of ['<b>', '', 'a'.repeat(200), 7]) expect(() => song(bad)).toThrow();
});

test('keeps the link to the original, only when it is a web page', () => {
  const link = 'https://imslp.org/wiki/Minuet_in_G';
  expect(readDetails(roundTrip({ ...sheetDetails, link }))).toMatchObject({ link });
  expect(readDetails(roundTrip(sheetDetails))).not.toHaveProperty('link');
  for (const bad of ['javascript:alert(1)', 'imslp.org/wiki', '', 7])
    expect(() => readDetails(roundTrip({ ...sheetDetails, link: bad }))).toThrow();
});

test('refuses a written song that would take hours, in any version', () => {
  const hours = { ...page, measures: 3000, bpm: 1 };
  const history = (over: Record<string, unknown>) => ({
    ...written(),
    edits: { Expert: { past: [], present: null, future: [], ...over } },
  });
  expect(() => readDetails(history({ present: page }))).not.toThrow();
  for (const over of [{ present: hours }, { past: [hours] }, { future: [hours] }])
    expect(() => readDetails(history(over))).toThrow();
  expect(() => readDetails({ ...written(), sheet: { ...newSong('').sheet, measures: 3000, bpm: 1 } })).toThrow();
});

const piece = { take: 'a-1', at: 0, from: 0, length: 960 };
test('checks recordings in a written song', () => {
  const take = { id: 'a-1', start: 0, bpm: 84, lead: 0.5, notes: [{ start: 0, end: 1, midi: 62 }] };
  const recorded = (over: Record<string, unknown> = {}) => ({
    ...written({ pieces: [piece] }),
    takes: [{ ...take, ...over }],
  });
  expect(readDetails(recorded())).toMatchObject({
    takes: [take],
    edits: { Beginner: { present: { pieces: [piece] } } },
  });
  for (const wrong of [{ id: '../evil' }, { id: 7 }, { bpm: 0 }, { lead: -1 }, { start: 0.5 }, { notes: 'x' }])
    expect(() => readDetails(recorded(wrong))).toThrow();
  expect(() => readDetails({ ...recorded(), takes: [take, take] })).toThrow();
  expect(() => readDetails(written({ pieces: [{ ...piece, take: '<b>' }] }))).toThrow();
  // Over each other, or past the end.
  for (const pieces of [[piece, piece], [{ ...piece, length: 1e8 }], [{ ...piece, from: -1 }]])
    expect(() => readDetails(written({ pieces }))).toThrow();
});

test('checks other endings', () => {
  const kept = (over = {}) => ({ score: { ...EMPTY_SCORE, measures: 2, ...over }, pieces: [], marks: [] });
  const endings = (over: Record<string, unknown> = {}) => ({
    measure: 1,
    chosen: 2,
    list: [{ id: 1, name: 'Slow', kept: kept() }, { id: 2 }],
    ...over,
  });
  const read = (over?: Record<string, unknown>) => readDetails(written({ endings: endings(over) }));
  expect(read()).toMatchObject({ edits: { Beginner: { present: { endings: endings() } } } });
  for (const wrong of [
    { measure: -1 },
    { measure: 1e6 },
    { chosen: 3 },
    { list: [{ id: 2 }] },
    { list: [{ id: 1 }, { id: 2 }] },
    { list: [{ id: 1, kept: kept({ measures: 1e6 }) }, { id: 2 }] },
    { list: [{ id: 1, kept: kept({ bpm: 1, measures: 3 }) }, { id: 2 }] },
    { list: [{ id: 1, kept: kept() }, { id: 1, kept: kept() }, { id: 2 }] },
  ])
    expect(() => read(wrong), JSON.stringify(wrong)).toThrow();
});

test('checks ideas', () => {
  const idea = { id: 1, name: 'Bridge', kept: { score: { ...EMPTY_SCORE, measures: 2 }, pieces: [], marks: [] } };
  const read = (ideas: unknown) => readDetails(written({ ideas }));
  expect(read([idea])).toMatchObject({ edits: { Beginner: { present: { ideas: [idea] } } } });
  const long = { ...idea, kept: { score: { ...EMPTY_SCORE, measures: 3, bpm: 1 } } };
  for (const wrong of [[idea, idea], [{ id: 1 }], [long], [{ ...idea, id: 0 }], 'x'])
    expect(() => read(wrong)).toThrow();
});

test('checks a second violin as it does the first', () => {
  const low = { start: 0, length: 960, midi: 60 };
  const line = (over = {}) => ({ notes: [low], rests: [{ start: 960, length: 960 }], ...over });
  const read = (second: unknown, over = {}) => readDetails(written({ second, ...over })).edits!.Beginner!.present!;
  expect(read(line())).toMatchObject({ second: line() });
  expect(read(line({ secret: 1 })).second).not.toHaveProperty('secret');
  const total = totalLength({ ...EMPTY_SCORE, measures: page.measures });
  for (const broken of [
    null,
    {},
    line({ notes: [low, low] }),
    line({ rests: [low] }),
    line({ notes: [{ ...low, start: total }] }),
    line({ tuplets: [{ start: 0, end: total, actual: 3, normal: 2 }] }),
  ])
    expect(() => read(broken)).toThrow();

  const kept = (other: unknown) => [{ id: 1, kept: { score: { ...EMPTY_SCORE, other } } }];
  expect(read(line(), { ideas: kept({ violin: 2, ...line() }) }).ideas![0].kept.score.other).toEqual({
    violin: 2,
    ...line(),
  });
  expect(() => read(line(), { ideas: kept(line({ notes: [low, low] })) })).toThrow();
});

test('checks which violin recordings and settings are for', () => {
  const piece = { take: 'a', at: 0, from: 0, length: 960 };
  const second = { ...piece, violin: 2 };
  const read = (pieces: unknown) => readDetails(written({ pieces })).edits!.Beginner!.present!.pieces;
  // Both can be recorded at one time, and neither twice.
  expect(read([piece, second])).toEqual([piece, second]);
  for (const pieces of [[second, second], [{ ...piece, violin: 3 }], [{ ...piece, violin: 1 }]])
    expect(() => read(pieces)).toThrow();

  const settings = (over: object) => readDetails({ ...details, settings: { ...details.settings, ...over } }).settings;
  expect(settings({ violin: 2, hearOther: true, onlyOpen: true, muted: [1], volumes: { second: 40 } })).toMatchObject({
    violin: 2,
    onlyOpen: true,
    hearOther: true,
    muted: [1],
    volumes: { second: 40 },
  });
  for (const over of [{ violin: 3 }, { muted: ['x'] }, { muted: [1, 2, 1] }, { volumes: { second: 101 } }])
    expect(() => settings(over)).toThrow();
});

test('checks the notes of a piano part', () => {
  const piano = [{ start: 0, length: 960, midi: 48 }];
  const song = (notes: unknown) => roundTrip({ ...sheetDetails, backing: undefined, piano: notes });
  expect(readDetails(song(piano)).piano).toEqual(piano);
  const strings = [{ ...piano[0], instrument: 'strings' }];
  expect(readDetails(song(strings)).piano).toEqual(strings);
  for (const wrong of [
    [{ start: -1, length: 960, midi: 48 }],
    [{ start: 0, length: 0, midi: 48 }],
    [{ start: 0, length: 960, midi: 200 }],
    [{ start: 0, length: 960, midi: 48, instrument: 'kazoo' }],
    'notes',
  ])
    expect(() => readDetails(song(wrong))).toThrow();
  // Strings can take too long where the piano doesn't, for example once the song is slower. The piano plays them then.
  const long = Array.from({ length: 1000 }, () => ({ start: 0, length: 96_000, midi: 48, instrument: 'strings' }));
  expect(readDetails(song(long)).piano).toEqual(long.map(({ instrument: _, ...rest }) => rest));
  // More sound than anyone could play would take hours to make.
  const busy = Array.from({ length: 10_000 }, (_, i) => ({ start: i * 10, length: 96_000, midi: 48 + (i % 30) }));
  expect(() => readDetails(song(busy))).toThrow();
});

test('reads the movements of each version, and a version without any', () => {
  const movements = [{ measure: 0 }, { measure: 3, title: 'Trio' }];
  expect(readDetails(written({ movements })).edits!.Beginner!.present).toEqual({ ...page, movements });
  expect(readDetails(written({ movements: [] })).edits!.Beginner!.present).toEqual({ ...page, movements: [] });
  expect(readDetails(written({ movements: [{ measure: 9 }] })).edits!.Beginner!.present).toEqual(page);
});

test('keeps the speeds of movements, and refuses those that cannot be played', () => {
  const movements = [{ measure: 0 }, { measure: 2, bpm: 60 }];
  expect(readDetails(written({ movements })).edits!.Beginner!.present).toEqual({ ...page, movements });
  const practised = (speeds: unknown) =>
    readDetails(roundTrip({ ...sheetDetails, settings: { ...sheetDetails.settings, speeds } })).settings;
  expect(practised({ 0: 1.2, 4: 0.5 }).speeds).toEqual({ 0: 1.2, 4: 0.5 });
  for (const bad of [{ 0: 9 }, { x: 1 }, 7]) expect(() => practised(bad)).toThrow();
});

test('lets sheet music last longer than a recording, and neither for hours', () => {
  expect(readDetails(roundTrip({ ...sheetDetails, duration: 800 })).duration).toBe(800);
  expect(() => readDetails(roundTrip({ ...sheetDetails, duration: 1000 }))).toThrow();
});
