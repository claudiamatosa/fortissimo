import { afterEach, expect, test, vi } from 'vitest';
import { decodeSong } from './decode';

const decodesTo = (channels: number[][], duration = 1) =>
  vi.stubGlobal(
    'OfflineAudioContext',
    class {
      decodeAudioData = async () => ({
        duration,
        numberOfChannels: channels.length,
        getChannelData: (i: number) => new Float32Array(channels[i]),
      });
    },
  );
afterEach(() => vi.unstubAllGlobals());

test('keeps both sides of a stereo song', async () => {
  decodesTo([
    [1, 2],
    [3, 4],
  ]);
  const { left, right } = await decodeSong(new ArrayBuffer(1));
  expect([[...left], [...right]]).toEqual([
    [1, 2],
    [3, 4],
  ]);
});

test('plays a mono song on both sides', async () => {
  decodesTo([[1, 2]]);
  const { left, right } = await decodeSong(new ArrayBuffer(1));
  expect([...right]).toEqual([...left]);
  expect(right).not.toBe(left);
});

test('accepts ten minutes and no more', async () => {
  decodesTo([[0]], 600);
  await expect(decodeSong(new ArrayBuffer(1))).resolves.toBeDefined();
  decodesTo([[0]], 601);
  await expect(decodeSong(new ArrayBuffer(1))).rejects.toMatchObject({ reason: 'too-long' });
});

test('says when a file cannot be read', async () => {
  vi.stubGlobal(
    'OfflineAudioContext',
    class {
      decodeAudioData = () => Promise.reject(new Error('bad data'));
    },
  );
  await expect(decodeSong(new ArrayBuffer(1))).rejects.toMatchObject({ reason: 'unreadable' });
});
