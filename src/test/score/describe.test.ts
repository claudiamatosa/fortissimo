import { barStart } from '@claudiamatosa/fortissimo-core/score/bars';
import { describeChange } from '@claudiamatosa/fortissimo-core/score/describe';
import {
  endSpanAt,
  moveSpanStart,
  moveTo,
  place,
  remove,
  removeTuplet,
  setFinger,
  setLength,
  setLoudness,
  setPitch,
  setString,
  startTriplet,
  toggleMark,
  toggleSign,
  toggleSpan,
  toggleTie,
} from '@claudiamatosa/fortissimo-core/score/edit';
import { itemAt } from '@claudiamatosa/fortissimo-core/score/items';
import type { Score, WrittenNote } from '@claudiamatosa/fortissimo-core/score/types';
import { describe, expect, test } from 'vitest';
import { sampleOpen, withTriplet } from '@/test/projects';

/** Starts G4 A4 B4 C5, in crotchets of 960 ticks. */
const { score } = sampleOpen();
const note = (index: number, from: Score = score) => from.notes[index];
const scoreOf = (edit: { score: Score }) => edit.score;

describe('says what one change did', () => {
  const held = scoreOf(toggleMark(score, note(0), 'hold'));
  const slurred = scoreOf(toggleSpan(score, note(0), 'slur'));
  const longSlur = scoreOf(endSpanAt(slurred, note(0, slurred), 'slur', 2880));
  const repeated = scoreOf(toggleSign(score, note(0), 'repeat-end'));
  const fingered = scoreOf(setFinger(score, note(0), 2));
  const loud = scoreOf(setLoudness(score, note(0), 'f'));
  const same = scoreOf(setPitch(score, note(1), { midi: 67, alter: 0 }));
  const rest = scoreOf(remove(score, note(0)));
  const triplet = withTriplet().score;

  test.each([
    [
      'a pitch',
      score,
      setPitch(score, note(0), { midi: 69, alter: 0 }),
      { kind: 'pitch', at: 0, from: { midi: 67 }, to: { midi: 69 } },
    ],
    ['a longer note', score, setLength(score, note(0), 1920), { kind: 'length', at: 0, item: { length: 1920 } }],
    ['a shorter note', score, setLength(score, note(1), 480), { kind: 'length', at: 960, item: { length: 480 } }],
    ['a note moved over another', score, moveTo(score, note(0), 960), { kind: 'moved', at: 960, item: { midi: 67 } }],
    [
      'a note moved by half a beat',
      score,
      moveTo(score, note(1), 1440),
      { kind: 'moved', at: 1440, item: { midi: 69 } },
    ],
    ['a note turned into a rest', score, remove(score, note(2)), { kind: 'deleted', at: 1920, item: { midi: 71 } }],
    [
      'a new note',
      rest,
      place(rest, { start: 480, length: 480, midi: 76 }),
      { kind: 'added', at: 480, item: { midi: 76 } },
    ],
    [
      'a new rest',
      score,
      place(score, { start: 960, length: 1920 }),
      { kind: 'added', at: 960, item: { length: 1920 } },
    ],
    ['a symbol', score, { score: held }, { kind: 'symbol', at: 0, symbol: 'hold', on: true }],
    [
      'a symbol taken away',
      held,
      toggleMark(held, note(0, held), 'hold'),
      { kind: 'symbol', at: 0, symbol: 'hold', on: false },
    ],
    [
      'a break on a rest',
      rest,
      toggleMark(rest, itemAt(rest, 0)!, 'break'),
      { kind: 'symbol', at: 0, symbol: 'break', on: true },
    ],
    ['a finger', score, { score: fingered }, { kind: 'symbol', at: 0, symbol: 'finger-2', on: true }],
    [
      'another finger',
      fingered,
      setFinger(fingered, note(0, fingered), 3),
      { kind: 'symbol', at: 0, symbol: 'finger-3', on: true },
    ],
    [
      'no finger',
      fingered,
      setFinger(fingered, note(0, fingered), undefined),
      { kind: 'symbol', at: 0, symbol: 'finger-2', on: false },
    ],
    ['a string', score, setString(score, note(0), 'G'), { kind: 'symbol', at: 0, symbol: 'string-G', on: true }],
    ['a loudness', score, { score: loud }, { kind: 'symbol', at: 0, symbol: 'f', on: true }],
    ['a slur', score, { score: slurred }, { kind: 'symbol', at: 0, symbol: 'slur', on: true }],
    ['the end of a slur', slurred, { score: longSlur }, { kind: 'ends', at: 0, span: 'slur' }],
    [
      'the start of a slur',
      longSlur,
      moveSpanStart(longSlur, note(0, longSlur), 'slur', 1),
      { kind: 'ends', at: 960, span: 'slur' },
    ],
    ['a tie', same, toggleTie(same, note(0, same)), { kind: 'symbol', at: 0, symbol: 'tie', on: true }],
    ['a repeat', score, { score: repeated }, { kind: 'sign', at: 0, sign: 'repeat-end', on: true }],
    [
      'a repeat taken away',
      repeated,
      toggleSign(repeated, note(0), 'repeat-end'),
      { kind: 'sign', at: 0, sign: 'repeat-end', on: false },
    ],
    [
      'a bar line in place of a repeat',
      repeated,
      toggleSign(repeated, note(0), 'double-bar'),
      { kind: 'sign', at: 0, sign: 'double-bar', on: true },
    ],
    [
      'a triplet taken away',
      triplet,
      removeTuplet(triplet, triplet.tuplets![0]),
      { kind: 'tuplet', at: 5760, actual: 3, on: false },
    ],
    ['a new triplet', score, startTriplet(score, note(1)), { kind: 'tuplet', at: 960, actual: 3, on: true }],
  ])('%s', (_, before, edit, expected) => {
    expect(describeChange(before, edit.score)).toMatchObject(expected);
  });
});

test('names the place of a change it has no words for', () => {
  const other: Score = {
    ...score,
    notes: score.notes.map((n): WrittenNote => (n.start === 960 ? { ...n, graces: [{ midi: 70 }] } : n)),
  };
  expect(describeChange(score, other)).toEqual({ kind: 'other', at: 960 });
  expect(describeChange(score, score)).toEqual({ kind: 'other', at: 0 });
});

describe('movements', () => {
  const two = {
    ...score,
    movements: [
      { measure: 0, title: 'I' },
      { measure: 1, title: 'II' },
    ],
  };
  test.each<[string, Score, Score, string]>([
    ['started', score, { ...score, movements: [{ measure: 1 }] }, 'started'],
    [
      'named',
      two,
      {
        ...two,
        movements: [
          { measure: 0, title: 'I' },
          { measure: 1, title: 'Trio' },
        ],
      },
      'named',
    ],
    ['joined', two, { ...two, movements: [{ measure: 0, title: 'I' }] }, 'joined'],
  ])('tells that a movement was %s', (_, before, after, how) => {
    expect(describeChange(before, after)).toEqual({ kind: 'movement', at: barStart(score, 1), how });
  });
});
