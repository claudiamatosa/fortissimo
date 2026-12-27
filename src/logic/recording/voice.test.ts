import { SAMPLE_RATE } from '@claudiamatosa/fortissimo-core/audio/types';
import { TICKS_PER_QUARTER } from '@claudiamatosa/fortissimo-core/score/ticks';
import { expect, test } from 'vitest';
import { tones } from '@/test/fakeMicrophone';
import type { VoicePiece } from './pieces';
import type { Take } from './take';
import { linesOf, mixVoice, tracePitch } from './voice';

const Q = 960;
/** Four crotchets at 60 a minute, half a second after the sound begins. */
const PITCHES = [62, 64, 66, 67];
const lead = 0.5;
const sound = new Float32Array(Math.round(5 * SAMPLE_RATE));
sound.set(tones(PITCHES, 1), lead * SAMPLE_RATE);
const take: Take = {
  id: 'a',
  start: 0,
  bpm: 60,
  lead,
  notes: PITCHES.map((midi, i) => ({ start: i, end: i + 0.95, midi })),
};
const piece: VoicePiece = { take: 'a', at: 0, from: 0, length: 4 * Q };
const { signal } = new AbortController();
const gridAt = (bpm: number) => ({ beats: Array.from({ length: 40 }, (_, i) => (i * 60) / bpm), beatsPerBar: 4, bpm });
const mix = (pieces: VoicePiece[], bpm = 60, takes = [take]) =>
  mixVoice(pieces, takes, { a: sound }, { grid: gridAt(bpm) }, 8);
/** The pitch at some times, to the nearest half step. */
const heard = async (mixed: Float32Array, times: number[]) => {
  const trace = await tracePitch(mixed, signal);
  return times.map((time) => Math.round(trace[Math.round(time * 100)]));
};

test('plays the first beat where the recording is', async () => {
  expect(await heard(mix([piece]), [0.4, 1.4, 2.4, 3.4, 4.5])).toEqual([62, 64, 66, 67, 0]);
  expect(await heard(mix([{ ...piece, at: 2 * Q }]), [1.4, 2.4, 3.4])).toEqual([0, 62, 64]);
});

test('plays a part of it from its own place', async () => {
  const later = { take: 'a', at: 0, from: 2 * Q, length: Q };
  expect(await heard(mix([later]), [0.4, 1.4])).toEqual([66, 0]);
});

test('follows another tempo at the same pitch', async () => {
  expect(await heard(mix([piece], 120), [0.2, 0.7, 1.2, 1.7, 2.4])).toEqual([62, 64, 66, 67, 0]);
  expect(await heard(mix([piece], 40), [0.7, 2.2, 3.7, 5.2])).toEqual([62, 64, 66, 67]);
});

test('puts what was sung late on the beat', () => {
  const late = { ...take, lead: lead - 0.1, notes: take.notes.map((n) => ({ ...n, start: n.start + 0.1 })) };
  const start = (mixed: Float32Array) => mixed.findIndex((v) => Math.abs(v) > 0.2) / SAMPLE_RATE;
  expect(start(mix([piece], 60, [late]))).toBeCloseTo(start(mix([piece])), 2);
});

test('raises quiet singing, and is silent without a sound', () => {
  const loudest = (mixed: Float32Array) => mixed.reduce((most, v) => Math.max(most, v), 0);
  expect(loudest(mix([piece]))).toBeCloseTo(0.8, 1);
  expect(loudest(mixVoice([piece], [take], {}, { grid: gridAt(60) }, 8))).toBe(0);
  expect(loudest(mix([{ ...piece, at: 1000 * Q }]))).toBe(0);
});

test('draws the exact pitch at its place, without a line through silence', async () => {
  const gap = Float32Array.from(sound);
  gap.fill(0, Math.round(2.5 * SAMPLE_RATE), Math.round(3.5 * SAMPLE_RATE));
  const lines = linesOf(piece, take, await tracePitch(gap, signal));
  expect(lines.length).toBeGreaterThanOrEqual(2);
  const points = lines.flat();
  const near = (beat: number) => points.find(([at]) => Math.abs(at - beat * Q) < 25)?.[1];
  expect(near(0.5)).toBeCloseTo(62, 1);
  expect(near(1.5)).toBeCloseTo(64, 1);
  expect(near(2.5)).toBeUndefined();
  expect(near(3.5)).toBeCloseTo(67, 1);
});

test('draws a low voice where its notes are written', async () => {
  const low = { ...take, notes: take.notes.map((n) => ({ ...n, midi: n.midi - 24 })) };
  const trace = new Float32Array(400).fill(38.2);
  expect(linesOf(piece, low, trace).flat()[50][1]).toBeCloseTo(62.2);
});

test('stops when nobody waits for it', async () => {
  const controller = new AbortController();
  const work = tracePitch(sound, controller.signal);
  controller.abort();
  await expect(work).rejects.toThrow();
});

test('stays in time where another speed starts in the middle of a recording', () => {
  // Two beats of a second each, then the rest in two seconds each.
  const beats = [0, 1, 2, 4, 6, 8, 10];
  const mixed = mixVoice(
    [piece],
    [take],
    { a: sound },
    { grid: { beats, beatsPerBar: 4, bpm: 60 }, changes: [2 * TICKS_PER_QUARTER] },
    12,
  );
  const even = mix([piece]);
  expect(mixed.subarray(SAMPLE_RATE * 0.5, SAMPLE_RATE * 1.5)).toEqual(
    even.subarray(SAMPLE_RATE * 0.5, SAMPLE_RATE * 1.5),
  );
});
