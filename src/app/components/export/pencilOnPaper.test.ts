import type { PencilMark } from '@claudiamatosa/fortissimo-core/score/marks';
import { expect, test, vi } from 'vitest';
import { rowsOn, typeOn, writeOn } from './pencilOnPaper';

const box = (x: number, y: number, width = 0) => ({ AbsolutePosition: { x, y }, Size: { width } });
const at = (RealValue: number) => ({ RealValue });
const note = (time: number, x: number, isGrace = false) => ({
  sourceNote: { IsGraceNote: isGrace, getAbsoluteTimestamp: () => at(time) },
  PositionAndShape: box(x, 12),
});
const measure = (time: number, x: number) => ({
  PositionAndShape: box(x, 10, 20),
  parentSourceMeasure: { AbsoluteTimestamp: at(time), Duration: at(1) },
  staffEntries: [0, 0.5].map((beat) => ({
    graphicalVoiceEntries: [{ notes: [note(time + beat, x + 1, true)] }, { notes: [note(time + beat, x + 4 + beat)] }],
  })),
});
/** A page that begins at 0, 1 in the units of the library, with one line of two measures. */
const page = {
  PositionAndShape: box(0, 1),
  MusicSystems: [{ StaffLines: [{ Measures: [measure(2, 5), measure(3, 25)] }] }, { StaffLines: [] }],
} as unknown as Parameters<typeof rowsOn>[0];
const rows = rowsOn(page);

test('finds the lines of music on a page, without grace notes', () => {
  expect(rows).toEqual([
    {
      start: 2 * 3840,
      end: 4 * 3840,
      left: 50,
      right: 450,
      top: 90,
      gap: 10,
      notes: [
        { start: 7680, x: 90, y: 110 },
        { start: 9600, x: 95, y: 110 },
        { start: 11520, x: 290, y: 110 },
        { start: 13440, x: 295, y: 110 },
      ],
    },
  ]);
});

test('draws lines on the page they belong to, and hands over words', () => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const marks: PencilMark[] = [
    {
      id: 1,
      colour: 'red',
      kind: 'beside',
      at: 7680,
      lines: [
        [
          [0, 6],
          [1, 6],
        ],
      ],
    },
    {
      id: 2,
      colour: 'blue',
      kind: 'beside',
      at: 0,
      lines: [
        [
          [0, 6],
          [1, 6],
        ],
      ],
    },
    { id: 3, colour: 'blue', kind: 'words', at: 7680, by: [1, 7], text: 'soft' },
  ];
  expect(writeOn(svg, marks, rows)).toEqual([{ text: 'soft', x: 100, y: 160, size: 24, colour: 'blue' }]);
  expect([...svg.children].map((path) => [path.getAttribute('d'), path.getAttribute('stroke')])).toEqual([
    ['M90 150L100 150', 'red'],
  ]);
});

test('adds words as a picture, in millimetres', async () => {
  const context = { measureText: () => ({ width: 361.6 }), fillText: vi.fn() };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never);
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:picture');
  const pdf = { addImage: vi.fn() };
  await typeOn(pdf, { text: 'soft', x: 100, y: 160, size: 24, colour: '#123456' }, 0.2);
  expect(context.fillText).toHaveBeenCalledWith('soft', 0, 96);
  // 400 by 192 dots, four to a unit.
  expect(pdf.addImage).toHaveBeenCalledWith('data:picture', 'PNG', 20, expect.closeTo(27.2), 20, expect.closeTo(9.6));
  vi.restoreAllMocks();
});
