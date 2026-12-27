import { encodeWav } from '@claudiamatosa/fortissimo-core/audio/wav';
import { describe, expect, test } from 'vitest';
import { renderEnsemble } from './ensemble';
import { mixStereo, renderMetronome, renderViolin } from './render';

const clicks = [0, 0.5, 1, 1.5, 2, 2.5].map((time, i) => ({ time, strong: i % 4 === 0 }));
const peak = (x: Float32Array, from: number, to: number, rate: number) =>
  x.slice(from * rate, to * rate).reduce((m, v) => Math.max(m, Math.abs(v)), 0);

test('plays the violin where notes are written and is silent elsewhere', () => {
  const audio = renderViolin([{ start: 0.5, end: 1, midi: 69 }], 3, 8000);
  expect(audio).toHaveLength(24000);
  expect(peak(audio, 0, 0.5, 8000)).toBe(0);
  expect(peak(audio, 0.6, 0.9, 8000)).toBeGreaterThan(0.05);
  expect(peak(audio, 1.05, 3, 8000)).toBe(0);
});

test('clicks on every beat, louder at the start of the bar', () => {
  const audio = renderMetronome(clicks, 3, 8000);
  expect(peak(audio, 0.5, 0.55, 8000)).toBeGreaterThan(0.1);
  expect(peak(audio, 0.3, 0.45, 8000)).toBeLessThan(0.01);
  expect(peak(audio, 2, 2.05, 8000)).toBeGreaterThan(peak(audio, 0.5, 0.55, 8000));
});

test('adds a mono track to both sides without clipping', () => {
  const loud = new Float32Array([0.9, -0.9]);
  const { left, right } = mixStereo({ left: loud, right: loud }, loud);
  expect(Math.max(...left.map(Math.abs))).toBeLessThanOrEqual(1);
  expect(right[1]).toBeLessThan(0);
});

test('writes a standard stereo WAV file', async () => {
  const wav = new DataView(encodeWav(new Float32Array([0, 1]), new Float32Array([-1, 0]), 44100));
  const text = (at: number) => String.fromCharCode(...[0, 1, 2, 3].map((i) => wav.getUint8(at + i)));
  expect([text(0), text(8), text(36)]).toEqual(['RIFF', 'WAVE', 'data']);
  expect(wav.getUint16(22, true)).toBe(2);
  expect(wav.getUint32(24, true)).toBe(44100);
  expect([44, 46, 48, 50].map((at) => wav.getInt16(at, true))).toEqual([0, -32767, 32767, 0]);
});

describe('the piano', () => {
  const RATE = 8000;
  const level = (samples: Float32Array, from: number, to: number) =>
    Math.max(...samples.slice(Math.round(from * RATE), Math.round(to * RATE)).map(Math.abs));

  test('is silent before the first note and sounds during each note', () => {
    const out = renderEnsemble([{ start: 0.5, end: 1, midi: 60 }], 2, RATE);
    expect(out).toHaveLength(2 * RATE);
    expect(level(out, 0, 0.49)).toBe(0);
    expect(level(out, 0.5, 0.6)).toBeGreaterThan(0.05);
  });

  test('fades after the attack, and stops soon after the note ends', () => {
    const out = renderEnsemble([{ start: 0, end: 1.5, midi: 60 }], 3, RATE);
    expect(level(out, 1.2, 1.4)).toBeLessThan(level(out, 0, 0.2));
    expect(level(out, 1.8, 3)).toBe(0);
  });

  test('never goes past full scale, even with many notes at once', () => {
    const chord = Array.from({ length: 10 }, (_, i) => ({ start: 0, end: 1, midi: 48 + i * 3 }));
    expect(level(renderEnsemble(chord, 1, RATE), 0, 1)).toBeLessThanOrEqual(1);
  });
});

test('joins a slurred note to the one before, where a new bow leaves a dip', () => {
  const rate = 8000;
  const quietest = (slurred: boolean) => {
    const audio = renderViolin(
      [
        { start: 0, end: 0.5, midi: 69 },
        { start: 0.5, end: 1, midi: 71, ...(slurred && { slurred }) },
      ],
      1.2,
      rate,
    );
    // The loudest moment in each few milliseconds around the change of note, and the quietest of those.
    const windows = Array.from({ length: 12 }, (_, i) => peak(audio, 0.47 + i * 0.005, 0.475 + i * 0.005, rate));
    return Math.min(...windows);
  };
  expect(quietest(false)).toBeLessThan(0.05);
  expect(quietest(true)).toBeGreaterThan(0.08);
});

test('plays louder where the note says so, and changes along a note that gets louder', () => {
  const rate = 8000;
  const soft = renderViolin([{ start: 0, end: 1, midi: 69, level: 0.5 }], 1, rate);
  const loud = renderViolin([{ start: 0, end: 1, midi: 69, level: 1.5 }], 1, rate);
  expect(peak(loud, 0.4, 0.6, rate) / peak(soft, 0.4, 0.6, rate)).toBeCloseTo(3, 1);
  const growing = renderViolin([{ start: 0, end: 1, midi: 69, level: 0.5, levelEnd: 1.5 }], 1, rate);
  expect(peak(growing, 0.8, 0.9, rate)).toBeGreaterThan(peak(growing, 0.1, 0.2, rate) * 1.8);
});

test('gives an accent more weight at its start only', () => {
  const rate = 8000;
  const plain = renderViolin([{ start: 0, end: 1, midi: 69 }], 1, rate);
  const accent = renderViolin([{ start: 0, end: 1, midi: 69, accent: true }], 1, rate);
  expect(peak(accent, 0.03, 0.08, rate)).toBeGreaterThan(peak(plain, 0.03, 0.08, rate) * 1.2);
  expect(peak(accent, 0.6, 0.8, rate)).toBeCloseTo(peak(plain, 0.6, 0.8, rate), 2);
});

test('lets a plucked note die away, where a bowed one is held', () => {
  const rate = 8000;
  const plucked = renderViolin([{ start: 0, end: 1, midi: 69, plucked: true }], 1.2, rate);
  expect(peak(plucked, 0, 0.05, rate)).toBeGreaterThan(0.1);
  expect(peak(plucked, 0.45, 0.6, rate)).toBeLessThan(peak(plucked, 0, 0.05, rate) * 0.1);
  expect(peak(plucked, 0.7, 1.2, rate)).toBe(0);
});
