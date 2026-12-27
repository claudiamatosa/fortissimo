import { drawMark, type PencilMark, type Spot, type StaffRow } from '@claudiamatosa/fortissimo-core/score/marks';
import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import type { Pencil } from '@/app/hooks/usePencil';
import { sampleOpen } from '@/test/projects';
import { renderInApp } from '@/test/renderInApp';
import { PencilSurface } from './PencilSurface';

const Q = 960;
/** The first two measures on one line of music, 50 pixels from note to note. */
const ROWS: StaffRow[] = [
  {
    start: 0,
    end: 8 * Q,
    left: 0,
    right: 450,
    top: 100,
    gap: 10,
    notes: Array.from({ length: 8 }, (_, i) => ({ start: i * Q, x: 50 + i * 50, y: 120 })),
  },
];
const words = (id: number, at: number, text: string): PencilMark => ({
  id,
  colour: 'blue',
  kind: 'words',
  at,
  by: [0, 7],
  text,
});

const setUp = (over: Partial<Pencil> = {}, marks: PencilMark[] = []) => {
  const pencil = { on: true, tool: 'draw', colour: 'red', close: vi.fn(), ...over } as Pencil;
  const drawn = marks.map((mark) => ({ mark, drawn: drawMark(mark, ROWS, 450)! }));
  const view = renderInApp(
    <div data-score-viewport>
      <PencilSurface pencil={pencil} rows={ROWS} drawn={drawn} />
    </div>,
    { open: { ...sampleOpen(), marks } },
  );
  const surface = screen.getByRole('application');
  const send = (type: 'pointerDown' | 'pointerMove' | 'pointerUp' | 'pointerCancel', at: Spot, more = {}) =>
    fireEvent[type](surface, { clientX: at.x, clientY: at.y, button: 0, buttons: 1, pointerId: 1, ...more });
  const draw = (points: Spot[], more = {}) => {
    send('pointerDown', points[0], more);
    for (const point of points.slice(1)) send('pointerMove', point, more);
    send('pointerUp', points.at(-1)!, more);
  };
  const changes = vi.mocked(view.store.changeMarks);
  return { ...view, pencil, surface, send, draw, changes, key: (key: string) => fireEvent.keyDown(surface, { key }) };
};
const across = [
  { x: 60, y: 110 },
  { x: 120, y: 130 },
  { x: 180, y: 110 },
];

beforeEach(() => {
  Element.prototype.scrollBy = vi.fn();
});

test('draws a line over the notes, in the colour of the pencil', () => {
  const { draw, changes } = setUp({ colour: 'blue' });
  draw(across);
  expect(changes).toHaveBeenCalledExactlyOnceWith(
    [expect.objectContaining({ colour: 'blue', kind: 'over' })],
    undefined,
  );
});

test('makes a dot where it is only pressed', () => {
  const { draw, changes } = setUp();
  draw([{ x: 100, y: 180 }]);
  expect(changes.mock.lastCall![0]).toEqual([expect.objectContaining({ kind: 'beside', at: Q, lines: [[[0, 8]]] })]);
});

test('draws nothing when the browser takes the press away', () => {
  const { send, changes } = setUp();
  send('pointerDown', across[0]);
  send('pointerMove', across[1]);
  send('pointerCancel', across[1]);
  expect(changes).not.toHaveBeenCalled();
});

test('scrolls with two fingers, and draws nothing until both are lifted', () => {
  const { send, draw, changes } = setUp();
  const finger = (pointerId: number) => ({ pointerType: 'touch', pointerId });
  send('pointerDown', { x: 100, y: 200 }, finger(1));
  send('pointerDown', { x: 200, y: 200 }, finger(2));
  send('pointerMove', { x: 100, y: 180 }, finger(1));
  expect(Element.prototype.scrollBy).toHaveBeenLastCalledWith(0, 10);
  send('pointerUp', { x: 200, y: 200 }, finger(2));
  send('pointerMove', { x: 100, y: 170 }, finger(1));
  send('pointerUp', { x: 100, y: 170 }, finger(1));
  expect(changes).not.toHaveBeenCalled();
  draw(across, finger(3));
  expect(changes).toHaveBeenCalledOnce();
});

test('leaves drawing to the stylus once there is one', () => {
  const { draw, changes } = setUp();
  draw(across, { pointerType: 'pen' });
  draw(across, { pointerType: 'touch', pointerId: 2 });
  expect(changes).toHaveBeenCalledOnce();
  expect(Element.prototype.scrollBy).toHaveBeenCalled();
});

test('types words where the music is pressed', async () => {
  const { user, draw, changes } = setUp({ tool: 'words' });
  draw([{ x: 110, y: 170 }]);
  const field = screen.getByRole('textbox', { name: 'Words to write' });
  expect(field).toHaveFocus();
  await user.type(field, ' light bow {Enter}');
  expect(changes).toHaveBeenCalledExactlyOnceWith([
    { id: 0, colour: 'red', kind: 'words', at: Q, by: [1, 7], text: 'light bow' },
  ]);
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(screen.getByRole('application')).toHaveFocus();
});

test('keeps words when something else is pressed, and not after Escape or without any', async () => {
  const { user, draw, changes, pencil } = setUp({ tool: 'words' });
  draw([{ x: 110, y: 170 }]);
  await user.type(screen.getByRole('textbox'), 'no{Escape}');
  expect(pencil.close).not.toHaveBeenCalled();
  draw([{ x: 110, y: 170 }]);
  await user.type(screen.getByRole('textbox'), ' {Enter}');
  expect(changes).not.toHaveBeenCalled();
  draw([{ x: 110, y: 170 }]);
  await user.type(screen.getByRole('textbox'), 'yes');
  fireEvent.blur(screen.getByRole('textbox'));
  expect(changes).toHaveBeenCalledOnce();
});

test('writes below a note with only the keyboard', async () => {
  const { user, key, changes } = setUp();
  key('Enter');
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  for (let i = 0; i < 3; i++) key('ArrowRight');
  key('ArrowLeft');
  expect(screen.getByText('Bar 1, beat 2')).toBeInTheDocument();
  key('Enter');
  await user.type(screen.getByRole('textbox'), 'slow{Enter}');
  expect(changes.mock.lastCall![0]).toEqual([expect.objectContaining({ at: Q, by: [0, 8.5], text: 'slow' })]);
});

test('rubs out every mark that is dragged over', () => {
  const marks = [words(1, 0, 'a'), words(2, 4 * Q, 'b'), words(3, 7 * Q, 'c')];
  const { draw, changes } = setUp({ tool: 'rub' }, marks);
  draw([
    { x: 20, y: 170 },
    { x: 55, y: 170 },
    { x: 255, y: 170 },
  ]);
  expect(changes.mock.calls.map(([left]) => left.map((m) => m.id))).toEqual([[2, 3], [3]]);
});

test('rubs out with only the keyboard', () => {
  const marks = [words(1, 4 * Q, 'later'), words(2, 0, 'first')];
  const { key, changes } = setUp({ tool: 'rub' }, marks);
  key('Delete');
  expect(changes).not.toHaveBeenCalled();
  key('ArrowRight');
  expect(screen.getByText('“first”, Bar 1, beat 1')).toBeInTheDocument();
  key('ArrowRight');
  expect(screen.getByText('“later”, Bar 2, beat 1')).toBeInTheDocument();
  key('Delete');
  expect(changes).toHaveBeenCalledExactlyOnceWith([marks[1]]);
});

test('says when there is nothing to rub out', () => {
  setUp({ tool: 'rub' });
  expect(screen.getByText('There are no pencil marks to erase')).toBeInTheDocument();
});

test('is put down with Escape, and leaves other keys alone', () => {
  const { key, surface, pencil, changes } = setUp();
  expect(fireEvent.keyDown(surface, { key: 'ArrowRight', metaKey: true })).toBe(true);
  key('Delete');
  expect(changes).not.toHaveBeenCalled();
  key('Escape');
  expect(pencil.close).toHaveBeenCalledOnce();
});
