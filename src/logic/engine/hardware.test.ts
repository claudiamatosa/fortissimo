import { expect, test } from 'vitest';
import { beatProviders, hasWebGpu, speedOf } from './hardware';
import { EngineError } from './types';

test('has WebGPU only with an adapter', async () => {
  expect(await hasWebGpu({ requestAdapter: async () => ({}) })).toBe(true);
  expect(await hasWebGpu(undefined)).toBe(false);
  expect(await hasWebGpu({ requestAdapter: async () => null })).toBe(false);
  expect(await hasWebGpu({ requestAdapter: () => Promise.reject(new Error('blocked')) })).toBe(false);
});

test('runs the beats on WebGPU when it can', () => {
  expect(beatProviders(true, false)).toEqual(['webgpu']);
  expect(beatProviders(true, true)).toEqual(['webgpu']);
});

test('falls back to WebAssembly only when allowed', () => {
  expect(beatProviders(false, true)).toEqual(['webgpu', 'wasm']);
  expect(() => beatProviders(false, false)).toThrow(EngineError);
  try {
    beatProviders(false, false);
  } catch (error) {
    expect((error as EngineError).reason).toBe('unsupported');
  }
});

test('knows when scores can be made at all', async () => {
  const gpu = { requestAdapter: async () => ({}) };
  const noGpu = { requestAdapter: async () => null };
  const everything = { Worker: class {}, WebAssembly };
  expect(await speedOf(gpu, everything)).toBe('fast');
  expect(await speedOf(noGpu, everything)).toBe('slow');
  expect(await speedOf(undefined, everything)).toBe('slow');
  expect(await speedOf(noGpu, { Worker: class {} })).toBe('none');
  expect(await speedOf(gpu, { WebAssembly })).toBe('none');
  const brokenWasm = { validate: () => false };
  expect(await speedOf(noGpu, { Worker: class {}, WebAssembly: brokenWasm })).toBe('none');
});
