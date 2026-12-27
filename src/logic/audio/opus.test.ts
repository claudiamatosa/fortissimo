import type { Stereo } from '@claudiamatosa/fortissimo-core/audio/types';
import { encodeWav } from '@claudiamatosa/fortissimo-core/audio/wav';
import { afterEach, expect, test, vi } from 'vitest';
import { opusHeader, writeOgg } from './ogg';
import { canCompress, decodeSound, matches } from './opus';

afterEach(() => vi.unstubAllGlobals());

const tone = (length = 44_100, change: (v: number, i: number) => number = (v) => v): Stereo => {
  const left = Float32Array.from({ length }, (_, i) => change(0.3 * Math.sin(i / 11) + 0.1 * Math.sin(i / 3.7), i));
  const right = Float32Array.from({ length }, (_, i) => change(0.2 * Math.sin(i / 17), i));
  return { left, right };
};
const ogg = (seconds: number) => {
  const packets = Array.from({ length: seconds * 50 + 1 }, () => new Uint8Array([0xfc, 1]));
  return new Uint8Array(writeOgg(packets, opusHeader(312), seconds * 48_000));
};
const decoding = (decode: () => Promise<unknown>) => {
  const decodeAudioData = vi.fn(decode);
  vi.stubGlobal(
    'OfflineAudioContext',
    class {
      decodeAudioData = decodeAudioData;
    },
  );
  return decodeAudioData;
};

test('matches the same sound with a little loss', () => {
  const noisy = tone(44_100, (v, i) => v + 0.01 * Math.sin(i * 1.7));
  expect(matches(tone(), noisy)).toBe(true);
  expect(matches(tone(), tone(44_101))).toBe(true);
});

test('does not match sound that is shifted, shorter, silent, of another loudness, or missing a side or a stretch', () => {
  const late = { left: new Float32Array([...new Float32Array(20), ...tone().left.slice(20)]), right: tone().right };
  late.left.set(tone().left.subarray(0, 44_080), 20);
  for (const [why, other] of [
    ['shifted', late],
    ['shorter', tone(43_000)],
    ['silent', tone(44_100, () => 0)],
    ['louder', tone(44_100, (v) => v * 3)],
    ['one side', { left: tone().left, right: new Float32Array(44_100) }],
    ['a stretch is gone', tone(44_100, (v, i) => (i > 30_000 && i < 40_000 ? 0 : v))],
    ['not a number', tone(44_100, (v, i) => (i === 500 ? Number.NaN : v))],
  ] as const)
    expect(matches(tone(), other), why).toBe(false);
});

test('a silent recording matches only silence', () => {
  const silence = tone(44_100, () => 0);
  expect(matches(silence, silence)).toBe(true);
  expect(matches(silence, tone())).toBe(false);
  // A track with a silent side, as from a mono recording on one side.
  const half = { left: tone().left, right: silence.right };
  expect(matches(half, half)).toBe(true);
});

test('decodes WAV itself and Opus with the browser', async () => {
  const wav = new Uint8Array(encodeWav(new Float32Array([0.5, 0]), new Float32Array([0, 0.25]), 44_100));
  expect((await decodeSound(wav)).left[0]).toBeCloseTo(0.5, 3);
  const { left, right } = tone(100);
  const decode = decoding(async () => ({ numberOfChannels: 2, getChannelData: (c: number) => (c ? right : left) }));
  expect(await decodeSound(ogg(1))).toEqual({ left, right });
  expect(decode).toHaveBeenCalledOnce();
});

test('refuses sound longer than a song before decoding it', async () => {
  const decode = decoding(async () => ({}));
  await expect(decodeSound(ogg(606))).rejects.toThrow('long');
  expect(decode).not.toHaveBeenCalled();
});

test('says when the browser cannot play the sound', async () => {
  decoding(() => Promise.reject(new DOMException('no', 'EncodingError')));
  await expect(decodeSound(ogg(1))).rejects.toMatchObject({ reason: 'sound' });
});

test('only compresses where the browser does it without harm', async () => {
  const config = { codec: 'opus', sampleRate: 48_000, numberOfChannels: 2, bitrate: 96_000 };
  const good = vi.fn(async () => new ArrayBuffer(1));
  expect(await canCompress(good)).toBe(false);
  const isConfigSupported = vi.fn(async () => ({ supported: true }));
  vi.stubGlobal('AudioEncoder', { isConfigSupported });
  expect(await canCompress(good)).toBe(true);
  expect(isConfigSupported).toHaveBeenCalledWith(config);
  // As in Safari 27, where the low note comes back too quiet.
  expect(await canCompress(async () => undefined)).toBe(false);
  expect(await canCompress(() => Promise.reject(new DOMException()))).toBe(false);
  isConfigSupported.mockResolvedValue({ supported: false });
  expect(await canCompress(good)).toBe(false);
});

test('quiet sound does not match silence, or louder noise', () => {
  const noise = (level: number) => tone(44_100, (_, i) => level * Math.sin(i * i * 1.3));
  const quiet = tone(44_100, (v) => v * 0.0015);
  expect(matches(quiet, quiet)).toBe(true);
  expect(
    matches(
      quiet,
      tone(44_100, () => 0),
    ),
  ).toBe(false);
  expect(matches(quiet, noise(0.004))).toBe(false);
  expect(
    matches(
      tone(44_100, () => 0),
      noise(0.002),
    ),
  ).toBe(false);
});

test('a little of the music may spread into the pause next to it', () => {
  // As loud as measured in Chrome and Firefox, where it lasts some hundredths of a second after an abrupt stop.
  const song = (pause: (i: number) => number) =>
    tone(4 * 44_100, (v, i) => (i < 2 * 44_100 || i >= 3 * 44_100 ? v : pause(i)));
  const spread = song((i) => 0.0037 * Math.sin(i / 11));
  expect(
    matches(
      song(() => 0),
      spread,
    ),
  ).toBe(true);
  expect(
    matches(
      song((i) => 0.0002 * Math.sin(i * i * 1.3)),
      spread,
    ),
  ).toBe(true);
});

test('a second of quiet hiss in a song may change, but not go away or grow', () => {
  const song = (hiss: (i: number) => number) =>
    tone(4 * 44_100, (v, i) => (i < 2 * 44_100 || i >= 3 * 44_100 ? v : hiss(i)));
  const before = song((i) => 0.0005 * Math.sin(i * i * 1.3));
  expect(
    matches(
      before,
      song((i) => 0.0005 * Math.sin(i * i * 1.7)),
    ),
  ).toBe(true);
  expect(
    matches(
      before,
      song(() => 0),
    ),
  ).toBe(false);
  expect(
    matches(
      before,
      song((i) => 0.02 * Math.sin(i * i * 1.7)),
    ),
  ).toBe(false);
});
