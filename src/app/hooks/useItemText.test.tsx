import { lineContext, noteFacts } from '@claudiamatosa/fortissimo-core/score/noteFacts';
import type { Score, ScoreItem, WrittenNote } from '@claudiamatosa/fortissimo-core/score/types';
import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { mixedMeters, sampleOpen } from '@/test/projects';
import { renderInApp } from '@/test/renderInApp';
import { useItemText } from './useItemText';

type Text = ReturnType<typeof useItemText>;

function Probe({ say }: { say: (text: Text) => string }) {
  return <p data-testid="said">{say(useItemText())}</p>;
}

const said = (score: Score, say: (text: Text) => string) => {
  renderInApp(<Probe say={say} />, { open: { ...sampleOpen(), score } });
  return screen.getByTestId('said').textContent;
};

const crotchets = (notes: (Partial<WrittenNote> & { midi: number })[], over: Partial<Score> = {}) =>
  mixedMeters({ notes: notes.map((n, i) => ({ start: i * 960, length: 960, ...n })), ...over });

const facts = (score: Score, item: ScoreItem) => noteFacts(score, item, lineContext(score));

test('names a whole note in order', () => {
  const score = crotchets([
    { midi: 69, marks: ['down-bow'], spans: { slur: 960 }, loudness: 'f', tied: true },
    { midi: 69 },
  ]);
  expect(said(score, (text) => text.describeFully(facts(score, score.notes[0]!), 'place'))).toBe(
    'A4, crotchet, open string on the A string, down bow, slur begins, loud, tied to the next, Bar 1, beat 1',
  );
});

test('leaves out the finger where there is no place', () => {
  const score = crotchets([{ midi: 50 }]);
  const words = said(score, (text) => text.describeFully(facts(score, score.notes[0]!), 'place'));
  expect(words).toBe('D3, crotchet, Bar 1, beat 1');
});

test('says the tuplet and the grace notes', () => {
  const score = mixedMeters({
    notes: [0, 320, 640].map((start, i) => ({
      start,
      length: 320,
      midi: 72,
      ...(i === 1 && { graces: [{ midi: 71 }] }),
    })),
    tuplets: [{ start: 0, end: 960, actual: 3, normal: 2 }],
  });
  expect(said(score, (text) => text.describeFully(facts(score, score.notes[1]!), 'beat'))).toBe(
    'C5, quaver, in a triplet, second finger on the A string, after a grace note, B, beat 1',
  );
});

test('says where a slur ends and where the loudness changes', () => {
  const score = crotchets([
    { midi: 76, spans: { crescendo: 960 } },
    { midi: 77, loudness: 'pp' },
  ]);
  expect(said(score, (text) => text.describeFully(facts(score, score.notes[1]!), 'beat'))).toBe(
    'F5, crotchet, first finger on the E string, getting louder ends, very soft, beat 2',
  );
});

test('names a rest with only the beat under a bar heading', () => {
  const score = crotchets([{ midi: 72 }]);
  const rest = { start: 2880, length: 960 };
  expect(said(score, (text) => text.describeFully(facts(score, rest), 'beat'))).toBe('crotchet rest, beat 4');
});

test('describes the start of a piece', () => {
  const key = { tonic: 2, minor: false, fifths: 2, scale: [] };
  const score = crotchets([]);
  expect(
    said(score, (text) => text.describeStart({ key, meter: { measure: 0, beats: 4, beatType: 4 }, bpm: 100 })),
  ).toBe('D major, 4 crotchets in a bar, 100 beats a minute');
});

test('describes a change of time signature on its own', () => {
  expect(said(crotchets([]), (text) => text.describeStart({ meter: { measure: 2, beats: 6, beatType: 8 } }))).toBe(
    '6 quavers in a bar',
  );
});

test('names the signs of a bar', () => {
  expect(
    said(crotchets([]), (text) =>
      ['repeat-start', 'dc-al-fine', 'to-coda'].map((s) => text.sign(s as never)).join(' | '),
    ),
  ).toBe('Start repeat | D.C., back to the beginning, then play to Fine | To Coda, jump to the coda');
});

test('says that a note is held over from the one before', () => {
  const score = crotchets([{ midi: 69, tied: true }, { midi: 69 }]);
  expect(said(score, (text) => text.describeFully(facts(score, score.notes[1]!), 'beat'))).toBe(
    'A4, crotchet, open string on the A string, held from the one before, beat 2',
  );
});
