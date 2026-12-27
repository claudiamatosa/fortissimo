import { itemsOf } from '@claudiamatosa/fortissimo-core/score/items';
import type { Score } from '@claudiamatosa/fortissimo-core/score/types';
import { screen, within } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { duetOpen, sampleOpen } from '@/test/projects';
import { renderInApp } from '@/test/renderInApp';
import { MusicText } from './MusicText';

const played = vi.hoisted(() => [] as number[]);
vi.mock('@/logic/audio/noteSound', () => ({
  NoteSound: class {
    play(midi: number) {
      played.push(midi);
    }
    close() {}
  },
}));
beforeEach(() => {
  played.length = 0;
});

const BAR = 3840;
const open = (over: Partial<Score> = {}) => {
  const base = sampleOpen();
  return { ...base, score: { ...base.score, ...over } };
};
const show = (onChoose = vi.fn(), position = -1, state = open()) =>
  renderInApp(<MusicText position={position} playing={false} follow onChoose={onChoose} />, { open: state });
/** The part under the heading of a bar, up to the next. */
const bar = (number: number) => screen.getByRole('heading', { level: 3, name: `Bar ${number}` }).closest('section')!;

test('starts with the key, time signature and speed', () => {
  show();
  const { score } = open();
  expect(screen.getByText(/ in a bar, \d+ beats a minute$/)).toHaveTextContent(`${score.bpm} beats a minute`);
});

test('has a heading for each bar', () => {
  show();
  const { score } = open();
  const headings = screen.getAllByRole('heading', { level: 3 });
  expect(headings.map((h) => h.textContent)).toEqual(Array.from({ length: score.measures }, (_, i) => `Bar ${i + 1}`));
});

test('has a heading for each titled movement', () => {
  show(
    vi.fn(),
    -1,
    open({
      movements: [
        { measure: 0, title: 'I. Allegro' },
        { measure: 2, title: 'II. Andante' },
      ],
    }),
  );
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
    'Music as text',
    'I. Allegro',
    'II. Andante',
  ]);
});

test('lists the notes and rests of each bar as buttons', () => {
  show();
  const { score } = open();
  const first = itemsOf(score).filter((item) => item.start < BAR);
  const buttons = within(bar(1)).getAllByRole('button');
  expect(buttons).toHaveLength(first.length);
  expect(buttons[0]).toHaveAccessibleName(/, beat 1$/);
  expect(buttons[0]).toHaveTextContent(/, beat 1$/);
});

test('lists the rest of a bar with no notes', () => {
  const { score } = open();
  show(vi.fn(), -1, open({ notes: score.notes.filter((n) => n.start >= BAR) }));
  expect(within(bar(1)).getByRole('button')).toHaveAccessibleName('semibreve rest, beat 1');
});

test('shows the signs at the start and end of a bar', () => {
  show(vi.fn(), -1, open({ signs: { 1: ['repeat-start', 'dc'] } }));
  const second = bar(2);
  const words = second.textContent!;
  expect(words.indexOf('Start repeat')).toBeLessThan(words.indexOf('beat 1'));
  expect(words.trim().endsWith('D.C., back to the beginning')).toBe(true);
});

test('moves playback to a chosen note and plays it', async () => {
  const onChoose = vi.fn();
  const { user } = show(onChoose);
  const { score } = open();
  const note = score.notes[0]!;
  await user.click(within(bar(1)).getAllByRole('button')[0]!);
  expect(onChoose).toHaveBeenCalledWith(note.start);
  expect(played).toEqual([note.midi]);
});

test('marks the note that sounds', () => {
  const { score } = open();
  const note = score.notes[2]!;
  show(vi.fn(), note.start + 1);
  const current = screen.getAllByRole('button').filter((b) => b.getAttribute('aria-current') === 'true');
  expect(current).toHaveLength(1);
  expect(current[0]).toHaveAttribute('data-note-start', String(note.start));
});

test('lists both violins in each bar when both are shown', async () => {
  const state = duetOpen();
  const { user, store } = show(vi.fn(), -1, state);
  const first = bar(1);
  const one = within(first).getByRole('list', { name: 'Violin 1' });
  const two = within(first).getByRole('list', { name: 'Violin 2' });
  expect(within(one).getAllByRole('button')[0]).toHaveAccessibleName(/^C5, crotchet/);
  expect(within(two).getAllByRole('button')[0]).toHaveAccessibleName(/^C4, crotchet/);
  await user.click(within(two).getAllByRole('button')[0]!);
  expect(store.changeSettings).toHaveBeenCalledWith({ violin: 2 });
});

test('lists only the violin that is shown', () => {
  show(vi.fn(), -1, duetOpen({ onlyOpen: true }));
  expect(within(bar(1)).queryByRole('list', { name: /^Violin/ })).not.toBeInTheDocument();
  expect(within(bar(1)).getAllByRole('button')[0]).toHaveAccessibleName(/^C5, crotchet/);
});

test('renders a long piece in one pass', () => {
  const notes = Array.from({ length: 400 * 4 }, (_, i) => ({ start: i * 960, length: 960, midi: 69 + (i % 5) }));
  const started = performance.now();
  show(vi.fn(), -1, open({ notes, measures: 400, meters: [{ measure: 0, beats: 4, beatType: 4 }] }));
  expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(400);
  expect(performance.now() - started).toBeLessThan(5000);
});
