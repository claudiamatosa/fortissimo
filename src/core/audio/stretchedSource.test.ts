import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { fakeAudio } from '@/test/fakeAudio';
import { evenPace, type Pace } from './pace';
import { StretchedSource } from './stretchedSource';

const RATE = 8000;
const track = {
  sampleRate: RATE,
  channels: [Float32Array.from({ length: 10 * RATE }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 200 * i) / RATE))],
};
let audio: ReturnType<typeof fakeAudio>;
let playing: StretchedSource | undefined;
beforeEach(() => {
  vi.useFakeTimers();
  audio = fakeAudio();
});
afterEach(() => {
  playing?.stop();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const start = ({
  speed = 1,
  ...place
}: {
  from: number;
  speed?: number;
  pace?: Pace;
  loop?: { from: number; to: number };
}) => {
  playing = new StretchedSource(new AudioContext(), {} as AudioNode, track, {
    when: 1,
    pace: evenPace(speed),
    ...place,
  });
  return playing;
};
/** Lets time pass, as when the song plays on. */
const playUntil = (time: number) => {
  for (; audio.now < time; audio.now += 0.25) vi.advanceTimersByTime(250);
};
/** What is heard from each moment on, with the fades between portions added together. */
function heard(from: number, to: number) {
  const out = new Float32Array(Math.round((to - from) * RATE));
  for (const [i, { at }] of audio.sources.entries()) {
    const start = Math.round((at - from) * RATE);
    audio.buffers[i][0].forEach((v, n) => {
      if (start + n >= 0 && start + n < out.length) out[start + n] += v;
    });
  }
  return out;
}

test('makes only a few seconds ahead, and more as it plays', () => {
  start({ from: 0, speed: 0.5 });
  const first = audio.sources.length;
  expect(audio.sources.at(-1)!.at).toBeLessThan(4);
  playUntil(5);
  expect(audio.sources.length).toBeGreaterThan(first);
  expect(audio.sources.at(-1)!.at).toBeLessThan(9);
});

test('joins the portions without clicks or gaps', () => {
  start({ from: 2, speed: 0.8 });
  playUntil(4);
  const sound = heard(1.1, 4);
  let steepest = 0;
  for (let i = 1; i < sound.length; i++) steepest = Math.max(steepest, Math.abs(sound[i] - sound[i - 1]));
  // The steepest part of the wave itself, and a little more.
  expect(steepest).toBeLessThan(0.5 * ((2 * Math.PI * 200) / RATE) * 1.3);
  for (let i = 0; i + 80 < sound.length; i += 80) expect(Math.max(...sound.subarray(i, i + 80))).toBeGreaterThan(0.4);
});

test('lasts as long as the rest of the recording at that speed', () => {
  start({ from: 8, speed: 0.5 });
  playUntil(10);
  const last = audio.sources.length - 1;
  expect(audio.sources[last].at + audio.buffers[last][0].length / RATE).toBeCloseTo(1 + 2 / 0.5, 3);
});

test('repeats a part without drifting', () => {
  start({ from: 3, speed: 0.5, loop: { from: 2, to: 3.2 } });
  playUntil(13);
  // 0.2 seconds to the end of the part, then 1.2 seconds again and again, each twice as long.
  const starts = audio.sources.map((s) => s.at);
  for (const round of [0, 1, 2, 3, 4]) {
    const expected = 1 + 0.4 + round * 2.4;
    expect(starts.some((at) => Math.abs(at - expected) < 1e-6)).toBe(true);
  }
});

test('catches up after a pause of the page, instead of falling behind', () => {
  start({ from: 0, speed: 0.5 });
  audio.now = 6.1;
  vi.advanceTimersByTime(250);
  const late = audio.sources.filter((s) => s.offset > 0);
  expect(late.length).toBeGreaterThan(0);
  for (const { at } of late) expect(at).toBe(6.1);
});

test('stops everything that was made ahead', () => {
  const source = start({ from: 0, speed: 0.5 });
  source.stop();
  expect(audio.sounding).toHaveLength(0);
  const made = audio.sources.length;
  playUntil(5);
  expect(audio.sources).toHaveLength(made);
});

test('changes speed along the way, on time', () => {
  start({
    from: 6,
    pace: [
      { from: 0, speed: 1 },
      { from: 7, speed: 0.5 },
    ],
  });
  playUntil(10);
  const last = audio.sources.length - 1;
  // One second as it is, then three that take six.
  expect(audio.sources.some(({ at }) => Math.abs(at - 2) < 0.001)).toBe(true);
  expect(audio.sources[last].at + audio.buffers[last][0].length / RATE).toBeCloseTo(1 + 1 + 6, 3);
});
