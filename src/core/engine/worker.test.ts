import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { SAMPLE_RATE } from '@/core/audio/types';
import { EngineError } from './types';
import type { Reply, Request } from './worker';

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
vi.mock('./beatModel', () => ({ detectBeats: models.beats }));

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

const stereo = (value: number) => ({ left: song().fill(value), right: song().fill(value) });
const send = async (request: Request) => {
  self.dispatchEvent(new MessageEvent('message', { data: request }));
  await vi.waitFor(() => expect(replies.at(-1)?.type).toMatch(/separated|done|failed/), 5000);
  return replies.at(-1)!;
};
const separate = (first = true) => send({ type: 'separate', part: stereo(0.5), first, allowSlow: false });
const finish = () =>
  send({ type: 'finish', audio: stereo(0.5), vocals: stereo(0.2), pitchModelUrl: '', allowSlow: false });
const updates = () => replies.flatMap((r) => (r.type === 'update' ? [r.update] : []));

test('separates one part and returns its voice', async () => {
  const reply = await separate();
  if (reply.type !== 'separated') throw new Error(JSON.stringify(reply));
  expect(reply.vocals.left[100]).toBeCloseTo(0.2);
  expect(reply.vocals.right[100]).toBeCloseTo(0.2);
});

test('downloads the tools with the first part, and tells of them once', async () => {
  await separate();
  expect([...new Set(updates().map((u) => u.step))]).toEqual(['tools', 'separate']);
  expect(updates().flatMap((u) => u.log ?? [])).toEqual([{ id: 'log.tools' }]);
  expect(models.load).toHaveBeenCalledTimes(2);
});

test('takes only the separation model for the parts after the first', async () => {
  await separate(false);
  expect(updates().some((u) => u.step === 'tools')).toBe(false);
  expect(updates().flatMap((u) => u.log ?? [])).toEqual([]);
  expect(models.load).toHaveBeenCalledTimes(1);
});

test('finishes the song from its voice: the melody, the beat, and the backing without the voice', async () => {
  const reply = await finish();
  if (reply.type !== 'done') throw new Error(JSON.stringify(reply));
  const { melody, grid, backing } = reply.analysis;
  expect(melody.map((n) => n.midi)).toEqual(sung.map((n) => n.pitchMidi));
  expect(grid).toMatchObject({ beatsPerBar: 4, bpm: 120 });
  expect(backing.left[100]).toBeCloseTo(0.3);
  expect([...new Set(updates().map((u) => u.step))]).toEqual(['notes', 'score']);
  expect(updates().every((u) => u.fraction >= 0 && u.fraction <= 1)).toBe(true);
  expect(updates().flatMap((u) => u.log ?? [])).toEqual([
    { id: 'log.notes', values: { found: 12, tidied: 0 } },
    { id: 'log.beat', values: { bpm: 120, beats: 4 } },
  ]);
});

test.each([
  ['unsupported', 'the browser has no graphics access', () => vi.stubGlobal('navigator', {})],
  ['download', 'a model does not download', () => models.load.mockRejectedValue(new EngineError('download'))],
  ['failed', 'a model breaks', () => models.separate.mockRejectedValue(new Error('out of memory'))],
])('fails a part with "%s" when %s', async (reason, _, setUp) => {
  setUp();
  expect(await separate()).toMatchObject({ type: 'failed', reason });
});

test.each([
  ['no-melody', 'there are too few notes', () => models.notes.mockReturnValue(sung.slice(0, 3))],
  ['no-beat', 'there is no steady beat', () => models.beats.mockResolvedValue({ beats: [], downbeats: [] })],
])('fails the song with "%s" when %s', async (reason, _, setUp) => {
  setUp();
  expect(await finish()).toMatchObject({ type: 'failed', reason });
});

test('reports errors thrown outside its own work, instead of hanging', () => {
  self.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: new Error('window is not defined') }));
  expect(replies).toEqual([{ type: 'failed', reason: 'failed', detail: 'Error: window is not defined' }]);
});
