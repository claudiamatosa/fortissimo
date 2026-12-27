import { EngineError } from './types';

/** How scores can be made here: on the graphics card, on the processor only, or not at all. */
export type Speed = 'fast' | 'slow' | 'none';

/** Whether there is a graphics card to compute on. On Linux, Brave and Firefox often have none, or refuse access. */
export async function hasWebGpu(gpu?: { requestAdapter(): Promise<unknown> }): Promise<boolean> {
  try {
    return Boolean(await gpu?.requestAdapter());
  } catch {
    return false;
  }
}

/** The smallest WebAssembly module: a browser that can't check it can't run the models at all. */
const EMPTY_MODULE = new Uint8Array([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00]);

/** Workers and WebAssembly, without which no model runs, such as with Lockdown Mode on an iPhone. */
function canRunModels(scope: { Worker?: unknown; WebAssembly?: { validate(bytes: BufferSource): boolean } }): boolean {
  try {
    return typeof scope.Worker === 'function' && Boolean(scope.WebAssembly?.validate(EMPTY_MODULE));
  } catch {
    return false;
  }
}

export async function speedOf(
  gpu: { requestAdapter(): Promise<unknown> } | undefined,
  scope: Parameters<typeof canRunModels>[0],
): Promise<Speed> {
  if (!canRunModels(scope)) return 'none';
  return (await hasWebGpu(gpu)) ? 'fast' : 'slow';
}

/**
 * Where the beat model runs: on the graphics card, or also on the processor when the person chose to wait.
 * Without either, no score can be made.
 */
export function beatProviders(fast: boolean, allowSlow: boolean): ('webgpu' | 'wasm')[] {
  if (fast) return ['webgpu'];
  if (allowSlow) return ['webgpu', 'wasm'];
  throw new EngineError('unsupported');
}
