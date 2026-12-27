import { SAMPLE_RATE } from '@claudiamatosa/fortissimo-core/audio/types';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { EngineError } from './types';
import type { Reply } from './worker';

const SECONDS = 10;
const song = () => new Float32Array(SECONDS * SAMPLE_RATE).fill(0.5);
const beats = Array.from({ length: SECONDS * 2 }, (_, i) => i / 2);
const sung = Array.from({ length: 12 }, (_, i) => ({
  startTimeSeconds: i / 2,
  durationSeconds: 0.5,
  pitchMidi: 67 + (i % 3) * 2,
  amplitude: 0.8,
}));

// The models are replaced; everything between them is real.
const models = vi.hoisted(() => ({ notes: vi.fn(), beats: vi.fn(), load: vi.fn(), separate: vi.fn() }));
vi.mock('onnxruntime-web/webgpu', () => ({
  env: { wasm: {} },
  Tensor: class {},
  InferenceSession: { create: async () => ({ release: async () => {} }) },
}));
vi.mock('demucs-web', () => ({
  DemucsProcessor: class {
    constructor(private options: { onProgress: (p: { progress: number }) => void }) {}
    loadModel = async () => {};
    separate = async (left: Float32Array, right: Float32Array) => {
      this.options.onProgress({ progress: 0.5 });
      return models.separate(left, right);
    };
  },
}));
vi.mock('@spotify/basic-pitch', () => ({
  BasicPitch: class {
    evaluateModel = async (
      _audio: Float32Array,
      onOutput: (...rows: number[][][]) => void,
      onProgress: (n: number) => void,
    ) => {
      onOutput([[0]], [[0]], [[0]]);
      onProgress(0.5);
    };
  },
  outputToNotesPoly: () => [],
  addPitchBendsToNoteEvents: () => [],
  noteFramesToTime: models.notes,
}));
vi.mock('./models', async (original) => ({
  ...(await original<typeof import('./models')>()),
  prepareModel: models.load,
  removeOldModels: async () => {},
}));
vi.mock('@claudiamatosa/fortissimo-core/engine/beatModel', () => ({ detectBeats: models.beats }));

let replies: Reply[];
beforeEach(async () => {
  models.notes.mockReturnValue(sung);
  models.beats.mockResolvedValue({ beats, downbeats: beats.filter((_, i) => i % 4 === 0) });
  models.load.mockImplementation(async (model: { bytes: number }, onBytes: (n: number) => void) => {
    onBytes(model.bytes);
    return async () => new ArrayBuffer(1);
  });
  models.separate.mockImplementation(async (left: Float32Array, right: Float32Array) => ({
    vocals: { left: left.map(() => 0.2), right: right.map(() => 0.2) },
  }));
  vi.stubGlobal('navigator', { gpu: { requestAdapter: async () => ({}) } });
  replies = [];
  vi.spyOn(self, 'postMessage').mockImplementation((message: Reply) => void replies.push(message));
  await import('./worker');
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const analyse = async () => {
  self.dispatchEvent(
    new MessageEvent('message', { data: { audio: { left: song(), right: song() }, pitchModelUrl: '' } }),
  );
  await vi.waitFor(() => expect(replies.at(-1)?.type).toMatch(/done|failed/), 5000);
  return replies.at(-1)!;
};

test('finds the melody and beat, and takes the voice out of the backing', async () => {
  const reply = await analyse();
  if (reply.type !== 'done') throw new Error(JSON.stringify(reply));
  const { melody, grid, backing } = reply.analysis;
  expect(melody.map((n) => n.midi)).toEqual(sung.map((n) => n.pitchMidi));
  expect(grid).toMatchObject({ beatsPerBar: 4, bpm: 120 });
  expect(backing.left[100]).toBeCloseTo(0.3);
});

test('reports each step in order, with something to tell the person waiting', async () => {
  await analyse();
  const updates = replies.flatMap((r) => (r.type === 'update' ? [r.update] : []));
  expect([...new Set(updates.map((u) => u.step))]).toEqual(['tools', 'separate', 'notes', 'score']);
  expect(updates.every((u) => u.fraction >= 0 && u.fraction <= 1)).toBe(true);
  expect(updates.flatMap((u) => u.log ?? [])).toEqual([
    { id: 'log.tools' },
    { id: 'log.separated' },
    { id: 'log.notes', values: { found: 12, tidied: 0 } },
    { id: 'log.beat', values: { bpm: 120, beats: 4 } },
  ]);
});

test.each([
  ['unsupported', 'the browser has no graphics access', () => vi.stubGlobal('navigator', {})],
  ['download', 'a model does not download', () => models.load.mockRejectedValue(new EngineError('download'))],
  ['no-melody', 'there are too few notes', () => models.notes.mockReturnValue(sung.slice(0, 3))],
  ['no-beat', 'there is no steady beat', () => models.beats.mockResolvedValue({ beats: [], downbeats: [] })],
  ['failed', 'a model breaks', () => models.separate.mockRejectedValue(new Error('out of memory'))],
])('fails with "%s" when %s', async (reason, _, setUp) => {
  setUp();
  expect(await analyse()).toMatchObject({ type: 'failed', reason });
});

test('reports errors thrown outside its own work, instead of hanging', () => {
  self.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: new Error('window is not defined') }));
  expect(replies).toEqual([{ type: 'failed', reason: 'failed', detail: 'Error: window is not defined' }]);
});
