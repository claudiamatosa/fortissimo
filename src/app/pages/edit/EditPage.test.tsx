import { itemAt, itemsOf } from '@claudiamatosa/fortissimo-core/score/items';
import { SIXTEENTH as S } from '@claudiamatosa/fortissimo-core/score/ticks';
import type { Score, ScoreItem, WrittenNote } from '@claudiamatosa/fortissimo-core/score/types';
import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { DrawnScore } from '@/app/components/score/ScoreView/useDrawnScore';
import type { OpenProject, ProjectStore } from '@/logic/project/projectStore';
import { fakeAudio } from '@/test/fakeAudio';
import { sampleOpen } from '@/test/projects';
import { renderInApp } from '@/test/renderInApp';
import { EditPage } from './EditPage';

// Drawing needs a real browser. Here every sixteenth is 10 pixels wide, all on one staff. This test counts in
// sixteenths, and its helpers convert to and from the ticks the app uses.
const drawn = vi.hoisted(() => ({ current: { items: [], measures: [] } as DrawnScore }));
const nothing = vi.hoisted((): DrawnScore => ({ items: [], measures: [] }));
vi.mock('@/app/components/score/ScoreView/useDrawnScore', () => ({
  useDrawnScore: () => ({
    host: { current: null },
    drawn: drawn.current,
    beside: nothing,
    both: drawn.current.measures,
    headings: [],
  }),
}));
const TOP = 100;
const GAP = 10;
/** Where a position in sixteenths is drawn. */
const xAt = (sixteenths: number) => sixteenths * 10 + 5;

function draw(score: Score): DrawnScore {
  const svg = document.body.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
  return {
    measures: Array.from({ length: score.measures }, (_, i) => ({
      start: i * 16 * S,
      end: (i * 16 + 16) * S,
      left: i * 160,
      right: i * 160 + 160,
      inner: i * 160,
      top: TOP,
      gap: GAP,
    })),
    items: itemsOf(score).map((item) => {
      const element = svg.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'g'));
      const box = { left: xAt(item.start / S) - 5, width: 10, top: TOP, bottom: TOP + 30 };
      Object.assign(element, {
        getBBox: () => ({ x: 0, y: 0, width: 10, height: 30 }),
        getScreenCTM: () => ({ a: 1 }),
        getBoundingClientRect: () => box,
      });
      return { start: item.start, end: item.start + item.length, isRest: !('midi' in item), element };
    }),
  };
}

/** The sample song starts G4 A4 B4 C5, in crotchets. */
function setUp(change: (score: Score) => Score = (score) => score, over: Partial<OpenProject> = {}) {
  const sample = sampleOpen();
  const open = { ...sample, score: change(sample.score), ...over };
  drawn.current = draw(open.score);
  const changeScore = vi.fn<ProjectStore['changeScore']>();
  const view = renderInApp(<EditPage />, { open, changeScore, path: '/songs/winter/edit' });
  const score = () => changeScore.mock.lastCall![0];
  return {
    ...view,
    canvas: screen.getByRole('application'),
    /** Something with the same name can be in both panels: `nth` counts them. */
    press: (name: string, nth = 0) =>
      view.user.click(screen.getAllByRole('button', { name, exact: true } as never)[nth]),
    tool: (name: string) =>
      view.user.click(
        within(screen.getByRole('complementary', { name: 'Add' })).getByRole('button', { name, exact: true } as never),
      ),
    mode: (name: string) => view.user.click(screen.getByRole('radio', { name })),
    key: (...keys: string[]) => {
      for (const key of keys) fireEvent.keyDown(screen.getByRole('application'), { key });
    },
    changed: score,
    edits: () => changeScore.mock.calls.length,
    noteAt: (start: number) => inSixteenths(itemAt(score(), start * S)) as WrittenNote,
  };
}
const at = (x: number, y: number, more = {}) => ({ clientX: x, clientY: y, button: 0, pointerId: 1, ...more });
const panel = () => screen.getByRole('complementary', { name: 'Selected note' });
const withNote = (start: number, changes: Partial<WrittenNote>) => (score: Score) => ({
  ...score,
  notes: score.notes.map((n) =>
    n.start === start * S
      ? {
          ...n,
          ...changes,
          ...(changes.spans && {
            spans: Object.fromEntries(Object.entries(changes.spans).map(([span, end]) => [span, end * S])),
          }),
        }
      : n,
  ),
});
/** An item as this test counts, in sixteenths. */
function inSixteenths(item: ScoreItem | undefined) {
  if (!item) return item;
  const { start, length } = item;
  const spans = 'spans' in item && item.spans;
  return {
    ...item,
    start: start / S,
    length: length / S,
    ...(spans && { spans: Object.fromEntries(Object.entries(spans).map(([span, end]) => [span, end / S])) }),
  };
}

beforeEach(() => {
  void fakeAudio();
  // A large window, with room for both panels.
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('min-width'),
    addEventListener() {},
    removeEventListener() {},
  }));
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

test('has the same sound controls as practice', async () => {
  const { user } = setUp();
  await user.click(screen.getByRole('button', { name: /^Sound, / }));
  expect(screen.getByRole('slider', { name: 'Violin volume' })).toHaveValue('100');
  expect(screen.getByRole('slider', { name: 'Violin tone' })).toHaveValue('0');
});

test('explains the keyboard until a note is chosen', async () => {
  const { canvas, key } = setUp();
  expect(panel()).toHaveTextContent('No note selected');
  expect(screen.getByRole('button', { name: 'Crotchet' })).toBeDisabled();
  fireEvent.pointerDown(canvas, at(xAt(8), 120));
  fireEvent.pointerUp(canvas, at(xAt(8), 120));
  expect(panel()).toHaveTextContent('BCrotchetBar 1, beat 3');
  expect(screen.getByText('B4, Crotchet, Bar 1, beat 3')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Crotchet', pressed: true })).toBeEnabled();
  key('Escape');
  expect(panel()).toHaveTextContent('No note selected');
});

test('chooses and moves notes with the arrow keys', () => {
  const { canvas, key, noteAt, edits } = setUp();
  key('ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft');
  expect(panel()).toHaveTextContent('beat 2');
  key('ArrowUp');
  expect(noteAt(4).midi).toBe(71);
  fireEvent.keyDown(canvas, { key: 'ArrowRight', altKey: true });
  expect(noteAt(6)).toMatchObject({ start: 6, midi: 69 });
  expect(edits()).toBe(2);
  key('x', 'Tab');
  expect(edits()).toBe(2);
});

test('drags a note up two steps, changing the score once', () => {
  const { canvas, noteAt, edits } = setUp();
  fireEvent.pointerDown(canvas, at(xAt(8), 120));
  fireEvent.pointerMove(canvas, at(xAt(8), 119));
  fireEvent.pointerMove(canvas, at(xAt(8) + 6, 110));
  expect(screen.getByText('D5')).toBeInTheDocument();
  expect(edits()).toBe(0);
  fireEvent.pointerUp(canvas, at(xAt(8) + 6, 110));
  expect(edits()).toBe(1);
  expect(noteAt(8)).toMatchObject({ start: 8, midi: 74 });
  expect(screen.queryByText('D5')).not.toBeInTheDocument();
});

test('drags a note to another time, saying what that cost', () => {
  const { canvas, noteAt } = setUp();
  fireEvent.pointerDown(canvas, at(xAt(8), 120));
  fireEvent.pointerMove(canvas, at(xAt(12), 120));
  fireEvent.pointerUp(canvas, at(xAt(12), 120));
  expect(noteAt(12)).toMatchObject({ start: 12, midi: 71 });
  expect(noteAt(8)).toEqual({ start: 8, length: 4 });
  expect(screen.getByText('1 note was removed to keep the music in time.')).toBeInTheDocument();
});

test('lets a finger scroll the score, and drag only the selected note', () => {
  const { canvas, edits, noteAt } = setUp();
  const touch = { pointerType: 'touch' };
  const swipe = () => {
    fireEvent.pointerDown(canvas, at(xAt(8), 120, touch));
    fireEvent.pointerMove(canvas, at(xAt(8), 100, touch));
    fireEvent.pointerUp(canvas, at(xAt(8), 100, touch));
  };
  swipe();
  expect(edits()).toBe(0);
  expect(panel()).toHaveTextContent('No note selected');
  fireEvent.pointerDown(canvas, at(xAt(8), 120, touch));
  fireEvent.pointerUp(canvas, at(xAt(8), 120, touch));
  swipe();
  // F sharp, as the key is G major.
  expect(noteAt(8).midi).toBe(78);
});

test('forgets a drag that the browser interrupts', () => {
  const { canvas, edits } = setUp();
  fireEvent.pointerDown(canvas, at(xAt(8), 120));
  fireEvent.pointerMove(canvas, at(xAt(8), 100));
  fireEvent.pointerCancel(canvas);
  fireEvent.pointerUp(canvas, at(xAt(8), 100));
  expect(edits()).toBe(0);
});

test('changes length, dot and accidental from the toolbar', async () => {
  const { key, tool, noteAt } = setUp();
  key('ArrowRight');
  await tool('Minim');
  expect(noteAt(0).length).toBe(8);
  await tool('Dotted');
  expect(noteAt(0).length).toBe(6);
  await tool('Flat');
  expect(noteAt(0)).toMatchObject({ midi: 66, alter: -1 });
});

test('changes the same things from the panel', async () => {
  const { key, press, noteAt } = setUp();
  key('ArrowRight', 'ArrowRight');
  await press('Lower');
  expect(noteAt(4).midi).toBe(67);
  await press('Earlier');
  expect(noteAt(2)).toMatchObject({ start: 2, midi: 69 });
  key('ArrowLeft', 'ArrowRight');
  await press('Shorter');
  expect(noteAt(4).length).toBe(3);
});

test.each([
  ['Higher', 4, { midi: 71 }],
  ['Later', 6, { start: 6 }],
  ['Longer', 4, { length: 6 }],
])('has a button for "%s"', async (name, position, expected) => {
  const { key, press, noteAt } = setUp();
  key('ArrowRight', 'ArrowRight');
  await press(name);
  expect(noteAt(position)).toMatchObject(expected);
});

test('fills a rest from its panel', async () => {
  const { key, user, noteAt } = setUp((score) => ({ ...score, notes: score.notes.slice(1) }));
  key('ArrowRight');
  await user.click(within(panel()).getByRole('button', { name: 'Add note' }));
  key('Enter');
  expect(noteAt(0)).toMatchObject({ start: 0, length: 4, midi: 71 });
});

test('ends a hairpin earlier', async () => {
  const { key, press, noteAt } = setUp(withNote(0, { spans: { crescendo: 8 } }));
  key('ArrowRight');
  await press('Getting louder', 1);
  expect(panel()).toHaveTextContent('Getting louder until');
  await press('End earlier');
  expect(noteAt(0).spans).toEqual({ crescendo: 4 });
});

test('turns a note into a rest', async () => {
  const { key, noteAt } = setUp();
  key('ArrowRight', 'Delete');
  expect(noteAt(0)).toEqual({ start: 0, length: 4 });
  expect(screen.getByText(/The note is now a rest/)).toBeInTheDocument();
});

test('ties only where the next note is the same', async () => {
  const { key, tool, noteAt } = setUp(withNote(4, { midi: 67 }));
  key('ArrowRight');
  await tool('Tie to next note');
  expect(noteAt(0).tied).toBe(true);
  key('ArrowRight');
  expect(screen.getByRole('button', { name: 'Tie to next note' })).toBeDisabled();
});

test('adds a note where the pointer is', async () => {
  const { canvas, tool, noteAt, mode } = setUp();
  await mode('Note');
  await tool('Quaver');
  await tool('Sharp');
  fireEvent.pointerMove(canvas, at(xAt(10), 100));
  expect(screen.getByText('F♯5')).toBeInTheDocument();
  fireEvent.pointerDown(canvas, at(xAt(10), 100));
  fireEvent.pointerUp(canvas, at(xAt(10), 100));
  expect(noteAt(10)).toEqual({ start: 10, length: 2, midi: 78, alter: 1 });
  // Still ready for another.
  expect(screen.getByRole('radio', { name: 'Note' })).toBeChecked();
});

test('adds a rest with the keyboard', async () => {
  const { key, noteAt, mode } = setUp();
  await mode('Rest');
  expect(screen.getByText(/select where the rest should go/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Sharp' })).toBeDisabled();
  key('ArrowLeft', 'ArrowRight', 'ArrowRight', 'Enter');
  expect(noteAt(4)).toEqual({ start: 4, length: 4 });
  // The next one goes after it.
  key('Enter');
  expect(noteAt(8)).toEqual({ start: 8, length: 4 });
  expect(screen.getByText('1 note was removed to keep the music in time.')).toBeInTheDocument();
});

test('adds repeats and jumps to the bar of the selected note', async () => {
  const { key, press, changed } = setUp((score) => ({ ...score, signs: { 0: ['double-bar'] } }));
  key('ArrowRight');
  expect(screen.getByRole('button', { name: 'Double bar', pressed: true })).toBeInTheDocument();
  await press('End repeat');
  expect(changed().signs).toEqual({ 0: ['repeat-end'] });
  expect(screen.getByText(/playback goes straight on/)).toBeInTheDocument();
  await press('D.C., back to the beginning');
  expect(screen.getByText('For all of bar 1. Choosing it again will remove it.')).toBeInTheDocument();
  await press('D.C. then play on');
  expect(changed().signs).toEqual({ 0: ['double-bar', 'dc'] });
  await press('Double bar');
  expect(changed().signs).toEqual({});
});

test('offers to adjust the backing track once the score leaves it', async () => {
  const { key, press, store } = setUp();
  key('ArrowRight');
  await press('Staccato');
  expect(screen.queryByRole('button', { name: 'Adjust backing track' })).not.toBeInTheDocument();
  await press('Hold');
  await press('Adjust backing track');
  expect(store.changeSettings).toHaveBeenLastCalledWith({ followScore: true });
  expect(screen.getByText('The backing track now matches your score.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Adjust backing track' })).not.toBeInTheDocument();
});

test('does not ask again once the backing follows the score', async () => {
  const { project } = sampleOpen({
    settings: { difficulty: 'Beginner', accompaniment: 'none', position: 0, followScore: true },
  });
  const { key, press } = setUp(undefined, { project });
  key('ArrowRight');
  await press('End repeat');
  expect(screen.getByText('Added. The backing track is rearranged to match.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Adjust backing track' })).not.toBeInTheDocument();
});

test('previews the exact note or rest that would be placed', async () => {
  const { tool, key, mode } = setUp();
  const shape = () => document.querySelector<SVGElement>('[data-shape]')!.dataset.shape;
  await mode('Note');
  expect(shape()).toBe('note-4');
  for (const [name, expected] of [
    ['Semibreve', 'note-16'],
    ['Quaver', 'note-2'],
    ['Dotted', 'note-3'],
    ['Semiquaver', 'note-1'],
  ]) {
    await tool(name);
    expect(shape()).toBe(expected);
  }
  await mode('Rest');
  expect(shape()).toBe('rest-1');
  await tool('Minim rest');
  await tool('Dotted');
  expect(shape()).toBe('rest-12');
  key('Escape');
  expect(document.querySelector('[data-shape]')).toBeNull();
});

test('shows lengths as rests while a rest is chosen', () => {
  const { key } = setUp((score) => ({ ...score, notes: score.notes.slice(1) }));
  key('ArrowRight');
  expect(screen.getByRole('button', { name: 'Crotchet rest', pressed: true })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Crotchet' })).not.toBeInTheDocument();
  expect(panel()).toHaveTextContent('Crotchet restBar 1, beat 1');
  expect(screen.getByText('Crotchet rest, Bar 1, beat 1')).toBeInTheDocument();
  key('ArrowRight');
  expect(screen.getByRole('button', { name: 'Crotchet', pressed: true })).toBeInTheDocument();
});

test('stops adding without changing anything', async () => {
  const { key, press, edits, mode } = setUp();
  await mode('Note');
  key('ArrowUp', 'Escape');
  await mode('Rest');
  await press('Done');
  await mode('Note');
  await mode('Select');
  expect(edits()).toBe(0);
  expect(panel()).toHaveTextContent('No note selected');
});

test('adds symbols to a note', async () => {
  const { key, press, noteAt } = setUp();
  key('ArrowRight');
  await press('Hold');
  expect(noteAt(0).marks).toEqual(['hold']);
  expect(screen.getByText(/there’s none in playback/)).toBeInTheDocument();
  await press('Next finger');
  expect(noteAt(0).finger).toBe(4);
  await press('f, Loud');
  expect(noteAt(0).loudness).toBe('f');
  await press('Slur');
  expect(noteAt(0).spans).toEqual({ slur: 4 });
});

test('moves the end of a slur with buttons or by dragging', async () => {
  const { key, press, noteAt } = setUp(withNote(0, { spans: { slur: 4 } }));
  key('ArrowRight');
  await press('Slur', 1);
  expect(panel()).toHaveTextContent(/Slur ends on\s*Bar 1, beat 2/);
  await press('End later');
  expect(noteAt(0).spans).toEqual({ slur: 8 });
  const [handle] = screen.getAllByTestId('span-handle');
  fireEvent.pointerDown(handle, at(45, 90));
  fireEvent.pointerMove(handle, at(125, 90));
  fireEvent.pointerUp(handle, at(125, 90));
  expect(noteAt(0).spans).toEqual({ slur: 12 });
});

test('moves the start of a slur by dragging, while its ends are shown', async () => {
  const { key, press, noteAt } = setUp(withNote(0, { spans: { slur: 12 } }));
  key('ArrowRight');
  expect(screen.getAllByTestId('span-handle')).toHaveLength(1);
  await press('Slur', 1);
  const start = screen.getAllByTestId('span-handle')[1];
  fireEvent.pointerDown(start, at(5, 90));
  fireEvent.pointerMove(start, at(45, 90));
  fireEvent.pointerUp(start, at(45, 90));
  expect(noteAt(4).spans).toEqual({ slur: 12 });
});

test('goes back from a slur to the note', async () => {
  const { key, press } = setUp(withNote(0, { spans: { slur: 4 } }));
  key('ArrowRight');
  await press('Slur', 1);
  expect(panel()).toHaveTextContent('SlurBar 1');
  await press('Back to the note');
  expect(panel()).toHaveTextContent('CrotchetBar 1, beat 1');
});

test('offers a rest only the symbols it can have', async () => {
  const { key, press, noteAt } = setUp((score) => ({ ...score, notes: score.notes.slice(1) }));
  key('ArrowRight');
  expect(panel()).toHaveTextContent('Crotchet rest');
  expect(screen.getByRole('button', { name: 'Staccato' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Slur' })).toBeDisabled();
  await press('Break');
  expect(noteAt(0)).toEqual({ start: 0, length: 4, marks: ['break'] });
});

test('undoes and redoes from the top bar and the keyboard', async () => {
  const { store, press } = setUp(undefined, { changes: 1, canUndo: true, canRedo: true });
  expect(screen.getByTestId('changes')).toHaveTextContent('1 change');
  await press('Undo');
  await press('Redo');
  fireEvent.keyDown(window, { key: 'z', metaKey: true });
  fireEvent.keyDown(window, { key: 'Z', ctrlKey: true, shiftKey: true });
  fireEvent.keyDown(window, { key: 'y', ctrlKey: true });
  fireEvent.keyDown(window, { key: 'z' });
  fireEvent.keyDown(window, { key: 's', metaKey: true });
  expect(store.undo).toHaveBeenCalledTimes(2);
  expect(store.redo).toHaveBeenCalledTimes(3);
});

test('asks before resetting', async () => {
  const { press, store } = setUp(undefined, { changes: 1, canUndo: true });
  await press('1 change');
  await press('Reset score');
  await press('Keep changes');
  expect(store.resetScore).not.toHaveBeenCalled();
});

test('starts with nothing selected at another difficulty', async () => {
  const { key, user, store } = setUp();
  key('ArrowRight');
  await user.click(screen.getByRole('button', { name: 'Level, Beginner' }));
  await user.click(screen.getByRole('radio', { name: 'Expert' }));
  expect(store.changeSettings).toHaveBeenCalledWith({ difficulty: 'Expert' });
  expect(panel()).toHaveTextContent('No note selected');
});

test('plays from the selected note, with any of the tracks', async () => {
  const { key, press, user, store } = setUp();
  const playback = screen.getByRole('region', { name: 'Playback' });
  expect(playback).not.toHaveTextContent('From this note');
  key('ArrowRight', 'ArrowRight', 'ArrowRight');
  expect(playback).toHaveTextContent('From this noteBar 1 of 8 · Beat 3');
  await user.click(screen.getByRole('button', { name: /^Sound, / }));
  await user.click(screen.getByRole('radio', { name: 'Original mix' }));
  expect(store.changeSettings).toHaveBeenLastCalledWith({ accompaniment: 'original-metronome' });
  await press('Play');
  expect(screen.getByTestId('playback-time')).toHaveTextContent('0:01');
  expect(await screen.findByRole('button', { name: 'Pause' })).toBeInTheDocument();
});

test('goes on playing while another note is chosen', async () => {
  const { key, press } = setUp();
  key('ArrowRight');
  await press('Play');
  key('ArrowRight', 'ArrowRight', 'ArrowRight');
  expect(screen.getByTestId('playback-time')).toHaveTextContent('0:00');
  expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
});

test('goes back to a note that is chosen again', () => {
  const { canvas } = setUp();
  const choose = () => {
    fireEvent.pointerDown(canvas, at(xAt(8), 120));
    fireEvent.pointerUp(canvas, at(xAt(8), 120));
  };
  choose();
  fireEvent.change(screen.getByRole('slider', { name: 'Position' }), { target: { value: '6' } });
  expect(screen.getByTestId('measure')).toHaveTextContent('Bar 4');
  choose();
  expect(screen.getByTestId('measure')).toHaveTextContent('Bar 1 of 8 · Beat 3');
});

test('asks for a bigger screen on phones', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  const { user, store, path } = renderInApp(<EditPage />, { open: sampleOpen(), path: '/songs/winter/edit' });
  expect(screen.getByRole('heading', { name: 'Arranging needs a bigger screen' })).toBeInTheDocument();
  expect(screen.queryByRole('application')).not.toBeInTheDocument();
  // Nothing can be changed here, so the bar has only the song name, and there is no line of shortcuts.
  for (const name of ['Undo', 'Redo', 'Export']) expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
  expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Save to this phone' }));
  expect(store.saveFile).toHaveBeenCalledOnce();
  await user.click(within(screen.getByRole('main')).getByRole('link', { name: 'Back to Practice' }));
  expect(path()).toBe('/songs/winter/practice');
});
