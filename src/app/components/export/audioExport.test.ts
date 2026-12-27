// @vitest-environment node

import { decodeOwnWav } from '@claudiamatosa/fortissimo-core/audio/wav';
import { expect, test } from 'vitest';
import { sampleOpen } from '@/test/projects';
import { type AudioExport, audioExport } from './audioExport';

const side = () => new Float32Array(44100).fill(0.25);
const open = sampleOpen({ duration: 1, backing: { left: side(), right: side() } });
const read = async (kind: AudioExport) => decodeOwnWav(new Uint8Array(await audioExport(open, kind).arrayBuffer()));
const loudest = (samples: Float32Array) => samples.reduce((a, b) => Math.max(a, Math.abs(b)), 0);
// Between the clicks at 0 and 0.5 seconds.
const QUIET = 15000;

test('exports the backing as it is', async () => {
  const { left, right } = await read('backing');
  expect(left).toHaveLength(44100);
  expect(loudest(left)).toBeCloseTo(0.25, 3);
  expect(right[QUIET]).toBeCloseTo(0.25, 3);
});

test('adds clicks to the backing', async () => {
  const { left } = await read('backing-metronome');
  expect(left[QUIET]).toBeCloseTo(0.25, 3);
  expect(loudest(left)).toBeGreaterThan(0.5);
});

test('exports the clicks on their own', async () => {
  const { left, right } = await read('metronome');
  expect(left[QUIET]).toBe(0);
  expect(loudest(left)).toBeGreaterThan(0.3);
  expect(right).toEqual(left);
});
