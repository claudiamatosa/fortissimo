import { expect, test } from 'vitest';
import { stretcher } from './stretch';

const RATE = 22_050;
const tone = (hertz: number, seconds: number, level = 0.5) =>
  Float32Array.from({ length: seconds * RATE }, (_, i) => level * Math.sin((2 * Math.PI * hertz * i) / RATE));

/** How often the wave goes up through zero, in a second. */
function pitchOf(samples: Float32Array) {
  let rises = 0;
  for (let i = 1; i < samples.length; i++) if (samples[i - 1] < 0 && samples[i] >= 0) rises++;
  return (rises * RATE) / samples.length;
}
const loudest = (samples: Float32Array) => samples.reduce((most, v) => Math.max(most, Math.abs(v)), 0);

test('leaves the recording as it is at the normal speed', () => {
  const song = tone(220, 1);
  const [out] = stretcher([song], RATE, 1, 0.25).read(RATE / 2);
  const start = Math.round(0.25 * RATE);
  for (let i = 0; i < out.length; i++) expect(out[i]).toBeCloseTo(song[start + i], 5);
});

test.each([0.5, 0.7, 0.9, 1.25, 1.5])('keeps the pitch and the loudness at %s times the speed', (speed) => {
  for (const hertz of [55, 110, 440, 1318]) {
    const [out] = stretcher([tone(hertz, 4)], RATE, speed, 0).read(Math.round(2 * RATE));
    expect(Math.abs(pitchOf(out) / hertz - 1)).toBeLessThan(0.015);
    // Waves that cancel each other out would leave quiet moments.
    for (let at = 0; at + 1000 <= out.length; at += 1000)
      expect(loudest(out.subarray(at, at + 1000))).toBeGreaterThan(0.45);
    expect(loudest(out)).toBeLessThan(0.55);
  }
});

test.each([0.5, 0.75, 1.5])('keeps beats in time at %s times the speed', (speed) => {
  // A click every half second, in quiet noise.
  const song = Float32Array.from({ length: 8 * RATE }, (_, i) => 0.01 * Math.sin(i * i));
  for (let beat = 0; beat < 16; beat++)
    for (let i = 0; i < 200; i++) song[(beat * RATE) / 2 + i] = Math.sin(i / 2) * Math.exp(-i / 50);
  const [out] = stretcher([song], RATE, speed, 0).read(Math.floor((7 * RATE) / speed));
  for (let beat = 1; beat < 13; beat++) {
    const expected = (beat / 2 / speed) * RATE;
    const from = Math.round(expected - 0.1 * RATE);
    const near = out.subarray(from, from + Math.round(0.2 * RATE));
    const heard = from + near.indexOf(near.reduce((most, v) => Math.max(most, v), 0));
    expect(Math.abs(heard - expected) / RATE).toBeLessThan(0.025);
  }
});

test('keeps both sides together, and gives the same sound in any portions', () => {
  const sides = [tone(220, 2), tone(330, 2)];
  const whole = stretcher(sides, RATE, 0.8, 0.5).read(9000);
  const parts = stretcher(sides, RATE, 0.8, 0.5);
  const joined = [parts.read(1234), parts.read(7766)];
  for (const side of [0, 1])
    expect([...joined[0][side], ...joined[1][side]].every((v, i) => v === whole[side][i])).toBe(true);
});

test('is silent after the end of the recording', () => {
  const [out] = stretcher([tone(220, 0.5)], RATE, 1.2, 0).read(RATE);
  expect(out.every(Number.isFinite)).toBe(true);
  expect(loudest(out.subarray(RATE / 2))).toBe(0);
});
