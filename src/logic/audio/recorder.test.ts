import { afterEach, expect, test, vi } from 'vitest';
import { fakeAudio } from '@/test/fakeAudio';
import { fakeMicrophone } from '@/test/fakeMicrophone';
import { LEAD, Recorder } from './recorder';

const RATE = 44_100;
const MEASURE = { seconds: 2, clicks: [0, 1].map((time) => ({ time, strong: !time })) };
afterEach(() => vi.unstubAllGlobals());

async function open(problem?: string) {
  const audio = fakeAudio();
  const microphone = fakeMicrophone(audio, { problem });
  const onSound = vi.fn();
  const onEnd = vi.fn();
  const start = () => Recorder.start({ measure: MEASURE, volume: 0.5, onSound, onEnd });
  return { audio, microphone, onSound, onEnd, start };
}

test('asks for the sound as it is, without what browsers change for calls', async () => {
  const { microphone, start } = await open();
  await start();
  expect(microphone.ask).toHaveBeenCalledWith({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
});

test('clicks for a measure, and goes on until it stops', async () => {
  const { audio, start, microphone } = await open();
  const recorder = await start();
  expect(audio.sources).toMatchObject([{ loop: [0, 2] }]);
  expect(audio.gains).toEqual([{ level: 0.5 }]);
  expect(recorder.position).toBeCloseTo(-2.15);
  audio.now = 3.15;
  expect(recorder.position).toBeCloseTo(1);
  recorder.close();
  expect([audio.closed, microphone.track.stopped]).toEqual([true, true]);
});

test('gives the sound from a little before the first beat', async () => {
  const { audio, microphone, onSound, start } = await open();
  const recorder = await start();
  // Counts up, so that each sample says when it was heard.
  microphone.hear(Float32Array.from({ length: 4 * RATE }, (_, i) => i / RATE));
  expect(onSound).toHaveBeenCalledWith(expect.any(Float32Array), RATE);
  expect(recorder.soundFrom).toBeCloseTo(-2.15);
  const { sound, sampleRate } = recorder.stop();
  expect(sampleRate).toBe(RATE);
  expect(sound[0]).toBeCloseTo(2.15 - LEAD, 2);
  expect(audio.closed).toBe(true);
  // What still arrives is not for anyone.
  onSound.mockClear();
  microphone.hear(new Float32Array(4096));
  expect(onSound).not.toHaveBeenCalled();
});

test('starts with silence when the microphone was late', async () => {
  const { audio, microphone, start } = await open();
  const recorder = await start();
  audio.now = 2.15;
  microphone.hear(new Float32Array(RATE).fill(0.5));
  const { sound } = recorder.stop();
  expect([sound[0], sound[Math.round(LEAD * RATE) + 10]]).toEqual([0, 0.5]);
});

test.each([
  ['NotAllowedError', 'refused'],
  ['NotFoundError', 'missing'],
  ['NotReadableError', 'failed'],
])('says what is wrong after a %s', async (name, problem) => {
  const { start } = await open(name);
  await expect(start()).rejects.toMatchObject({ problem });
});

test('lets go of the microphone when the sound cannot start', async () => {
  const { microphone, start, audio } = await open();
  vi.stubGlobal('AudioWorkletNode', undefined);
  await expect(start()).rejects.toMatchObject({ problem: 'failed' });
  expect([audio.closed, microphone.track.stopped]).toEqual([true, true]);
});

test('says when the microphone is taken away', async () => {
  const { microphone, onEnd, start } = await open();
  await start();
  microphone.track.onended!();
  expect(onEnd).toHaveBeenCalled();
});

test('plays music once, from the beginning of the count', async () => {
  const { audio } = await open();
  const along = vi.fn(() => new Float32Array(2 * RATE));
  await Recorder.start({ measure: MEASURE, volume: 0.5, along, onSound: vi.fn(), onEnd: vi.fn() });
  expect(along).toHaveBeenCalledWith(RATE / 2);
  expect(audio.sources).toMatchObject([{ loop: [0, 2] }, { at: audio.sources[0].at }]);
  expect(audio.sources[1].loop).toBeUndefined();
});
