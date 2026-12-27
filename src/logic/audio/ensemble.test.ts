import { describe, expect, it } from 'vitest';
import { ensembleSounds, renderEnsemble } from './ensemble';

const RATE = 8000;
const held = { start: 0, end: 4, midi: 57 };
const rms = (sound: Float32Array) => Math.sqrt(sound.reduce((sum, v) => sum + v * v, 0) / sound.length);
/** How loud it is for a moment from `s` seconds. */
const at = (sound: Float32Array, s: number) => rms(sound.subarray(s * RATE, (s + 0.2) * RATE));

describe.each(['strings', 'winds'] as const)('%s', (instrument) => {
  it('hold a note, where a piano fades', () => {
    const sound = renderEnsemble([{ ...held, instrument }], 5, RATE);
    expect(at(sound, 3) / at(sound, 1)).toBeGreaterThan(0.8);
    const piano = renderEnsemble([held], 5, RATE);
    expect(at(piano, 3) / at(piano, 1)).toBeLessThan(0.2);
  });

  it('start with the note and stop soon after it', () => {
    const sound = renderEnsemble([{ start: 1, end: 2, midi: 57, instrument }], 4, RATE);
    expect(at(sound, 0.7)).toBe(0);
    expect(at(sound, 1.4)).toBeGreaterThan(0.01);
    expect(at(sound, 2.3)).toBe(0);
  });

  it('stay as loud in a note that is cut by the end of the song', () => {
    const whole = renderEnsemble([{ ...held, instrument }], 5, RATE);
    for (const past of [0.01, 1]) {
      const cut = renderEnsemble([{ ...held, instrument }], held.end - past, RATE);
      expect(rms(cut.subarray(-0.05 * RATE)) / at(whole, 2)).toBeCloseTo(1, 0);
      expect(at(cut, 1)).toBeCloseTo(at(whole, 1), 5);
    }
  });

  it('are heard in a very short note, without a click at the start', () => {
    const sound = renderEnsemble([{ start: 0, end: 0.05, midi: 81, instrument }], 1, RATE);
    expect(rms(sound.subarray(0, 0.05 * RATE))).toBeGreaterThan(0.005);
    expect(Math.abs(sound[1])).toBeLessThan(0.01);
  });

  it('play the pitch that is written', () => {
    const sound = renderEnsemble([{ ...held, midi: 69, instrument }], 5, RATE).subarray(RATE, 2 * RATE);
    const strength = (hertz: number) => {
      let [re, im] = [0, 0];
      sound.forEach((v, i) => {
        re += v * Math.cos((2 * Math.PI * hertz * i) / RATE);
        im += v * Math.sin((2 * Math.PI * hertz * i) / RATE);
      });
      return Math.hypot(re, im);
    };
    expect(strength(440)).toBeGreaterThan(5 * strength(415));
    expect(strength(440)).toBeGreaterThan(5 * strength(466));
  });
});

it('never clips', () => {
  const chord = Array.from({ length: 24 }, (_, i) => ({ ...held, midi: 40 + i, instrument: 'strings' as const }));
  const loudest = renderEnsemble(chord, 5, RATE).reduce((most, v) => Math.max(most, Math.abs(v)), 0);
  expect(loudest).toBeLessThanOrEqual(0.9001);
});

it('counts a held note as more work for strings and winds than for a piano that fades', () => {
  const long = { start: 0, end: 60, midi: 57 };
  expect(ensembleSounds(long)).toBeLessThan(4);
  expect(ensembleSounds({ ...long, instrument: 'winds' })).toBeGreaterThan(60);
  expect(ensembleSounds({ ...long, instrument: 'strings' })).toBeGreaterThan(
    ensembleSounds({ ...long, instrument: 'winds' }),
  );
});
