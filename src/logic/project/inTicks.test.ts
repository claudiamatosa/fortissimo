import { expect, test } from 'vitest';
import { inTicks } from './inTicks';

const old = {
  title: 'Old',
  sheet: {
    notes: [{ start: 4, length: 2, midi: 60, spans: { slur: 8 } }],
    rests: [{ start: 0, length: 4 }],
    beatsPerBar: 3,
    measures: 2,
  },
  edits: {
    Beginner: {
      past: [null, { notes: [{ start: 0, length: 4, midi: 62 }], changes: 1 }],
      present: { notes: [{ start: 1, length: 3, midi: 64 }], rests: [{ start: 0, length: 1 }], changes: 2 },
      future: [],
    },
  },
};

test('counts the positions and lengths of older songs in ticks', () => {
  const song = inTicks(old) as typeof old & { sheet: { meters: unknown } };
  expect(song.sheet.notes).toEqual([{ start: 960, length: 480, midi: 60, spans: { slur: 1920 } }]);
  expect(song.sheet.rests).toEqual([{ start: 0, length: 960 }]);
  expect(song.sheet.meters).toEqual([{ measure: 0, beats: 3, beatType: 4 }]);
  expect(song.sheet).not.toHaveProperty('beatsPerBar');
  expect(song.edits.Beginner.past).toEqual([null, { notes: [{ start: 0, length: 960, midi: 62 }], changes: 1 }]);
  expect(song.edits.Beginner.present).toEqual({
    notes: [{ start: 240, length: 720, midi: 64 }],
    rests: [{ start: 0, length: 240 }],
    changes: 2,
  });
  expect(old.sheet.notes[0].start).toBe(4);
});

test('leaves anything strange for the checks to refuse', () => {
  for (const odd of [null, 3, 'song', [], { sheet: 'x', edits: { Beginner: { past: 'y' } } }])
    expect(() => inTicks(odd)).not.toThrow();
});
