import { staffPlace } from '@claudiamatosa/fortissimo-core/score/spelling';
import { describe, expect, test } from 'vitest';
import {
  anchorAt,
  anchorsOfBoth,
  bottomOf,
  heightOf,
  isOnOther,
  measureAt,
  placeAt,
  positionAt,
  rowsOf,
  xOf,
} from './geometry';

const bar = (start: number, left: number, top: number) => ({
  start,
  end: start + 16,
  left,
  right: left + 200,
  inner: left,
  top,
  gap: 10,
});
/** Two bars on the first line and one on the second. */
const measures = [bar(0, 0, 100), bar(16, 200, 100), bar(32, 0, 200)];
const anchors = [
  { start: 0, x: 40 },
  { start: 8, x: 100 },
  { start: 12, x: 140 },
  { start: 16, x: 240 },
];

test('finds the bar on the nearest line of music', () => {
  expect(measureAt({ measures }, { x: 10, y: 120 })?.start).toBe(0);
  expect(measureAt({ measures }, { x: 250, y: 90 })?.start).toBe(16);
  expect(measureAt({ measures }, { x: 10, y: 175 })?.start).toBe(32);
  expect(measureAt({ measures }, { x: 10, y: 20 })).toBeUndefined();
  expect(measureAt({ measures }, { x: 250, y: 220 })).toBeUndefined();
});

test('reads heights as lines and spaces', () => {
  expect(placeAt(measures[0], 100)).toBe(staffPlace(77, 0));
  expect(placeAt(measures[0], 120)).toBe(staffPlace(71, 0));
  expect(placeAt(measures[0], heightOf(measures[0], 30))).toBe(30);
});

test('selects the nearest note in the bar, if it is near', () => {
  expect(anchorAt(measures[0], anchors, 112)?.start).toBe(8);
  expect(anchorAt(measures[0], anchors, 70)).toBeUndefined();
  expect(anchorAt(measures[0], anchors, 190)).toBeUndefined();
});

test.each([
  [10, 2, 0],
  [70, 2, 4],
  [100, 2, 8],
  [128, 1, 11],
  [128, 2, 10],
  [199, 2, 14],
  [300, 2, 14],
])('turns x = %s into a position in steps of %s', (x, step, expected) => {
  expect(positionAt(measures[0], anchors, x, step)).toBe(expected);
});

test('places positions between the notes around them', () => {
  expect(xOf(measures[0], anchors, 4)).toBe(70);
  expect(xOf(measures[0], anchors, 8)).toBe(100);
  expect(xOf(measures[0], anchors, 14)).toBe(170);
});

test('spreads the beats of an empty bar evenly, wherever its rest is drawn', () => {
  const empty = { ...measures[0], inner: 40 };
  const rest = [{ start: 0, x: 120, isRest: true }];
  expect([0, 4, 8, 12, 16].map((p) => xOf(empty, rest, p))).toEqual([50, 90, 130, 170, 210]);
  expect([45, 95, 130, 168, 199].map((x) => positionAt(empty, rest, x, 4))).toEqual([0, 4, 8, 12, 12]);
  expect(xOf(empty, [], 8)).toBe(130);
});

test('joins the bars on each line of music, with the notes on it', () => {
  const placed = [...anchors, { start: 16, x: 250 }, { start: 32, x: 40 }].map((a) => ({
    ...a,
    top: 100,
    bottom: 120,
  }));
  const rows = rowsOf(measures, placed);
  expect(rows.map(({ start, end, left, right, notes }) => [start, end, left, right, notes.length])).toEqual([
    [0, 32, 0, 400, 4],
    [32, 48, 0, 200, 1],
  ]);
  expect(rows[0].notes[1]).toEqual({ start: 8, x: 100, y: 110 });
});

describe('two staves', () => {
  const first = measures.slice(0, 2);
  const upper = first.map((m) => ({ ...m, bottom: m.top + 4 * m.gap + 110 }));
  const lower = first.map((m) => ({ ...m, top: m.top + 110 }));
  const staves = [{ measures: first }, { measures: lower }] as const;
  const [{ top, gap }] = measures;

  test('a press belongs to the nearest one, whichever is open', () => {
    const on = (y: number) => [isOnOther(...staves, { x: 50, y }), isOnOther(staves[1], staves[0], { x: 50, y })];
    expect(on(top)).toEqual([false, true]);
    expect(on(top + 110)).toEqual([true, false]);
    expect(on(top + 2 * gap + 50)).toEqual([false, true]);
    expect(on(top + 2 * gap + 60)).toEqual([true, false]);
  });

  test('count as one for what covers both', () => {
    expect(bottomOf(measures[0])).toBe(top + 4 * gap);
    expect(bottomOf(upper[0])).toBe(top + 4 * gap + 110);
    expect(measureAt({ measures: upper }, { x: 50, y: top + 4 * gap + 100 })?.start).toBe(0);
  });

  test('beats are where there are notes, not where the rest of an empty measure is', () => {
    const rest = [{ start: 0, x: 120, isRest: true }];
    const notes = [
      { start: 0, x: 40 },
      { start: 8, x: 100 },
    ];
    expect(anchorsOfBoth(first, rest, notes)).toEqual(notes);
    expect(anchorsOfBoth(first, notes, rest)).toEqual(notes);
    expect(anchorsOfBoth(first, rest, [])).toBe(rest);
  });

  test('lines of music know which violin they are of', () => {
    expect(rowsOf(measures, [])[0]).not.toHaveProperty('violin');
    expect(rowsOf(lower, [], 2)[0]).toMatchObject({ violin: 2, top: top + 110 });
  });
});
