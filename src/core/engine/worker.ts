import './workerSetup';
import type { Stereo } from '@claudiamatosa/fortissimo-core/audio/types';
import { backingOf } from '@claudiamatosa/fortissimo-core/engine/backing';
import type { BeatSession } from '@claudiamatosa/fortissimo-core/engine/beatModel';
import { beatGrid } from '@claudiamatosa/fortissimo-core/engine/beats';
import { melodyFromPitch } from '@claudiamatosa/fortissimo-core/engine/melody';
import { halveSampleRate, toMono } from '@claudiamatosa/fortissimo-core/engine/signal';
import type { BeatGrid, SungNote } from '@claudiamatosa/fortissimo-core/score/types';
import { addPitchBendsToNoteEvents, BasicPitch, noteFramesToTime, outputToNotesPoly } from '@spotify/basic-pitch';
import { DemucsProcessor } from 'demucs-web';
import * as ort from 'onnxruntime-web/webgpu';
import { beatProviders, hasWebGpu } from './hardware';
import { MODELS, prepareModel, removeOldModels } from './models';
import { type Analysis, EngineError, type FailureReason, type LogEntry, type Step, type Update } from './types';

export interface Request {
  audio: Stereo;
  pitchModelUrl: string;
  /** Run on the processor when there is no graphics card: the person chose to wait. */
  allowSlow: boolean;
}
export type Reply =
  | { type: 'update'; update: Update }
  | { type: 'done'; analysis: Analysis }
  | { type: 'failed'; reason: FailureReason; detail: string };

// GitHub Pages cannot send the headers that threads need.
ort.env.wasm.numThreads = 1;

const reply = (message: Reply, transfer: Transferable[] = []) => self.postMessage(message, { transfer });
const report = (step: Step, fraction: number, log?: LogEntry) =>
  reply({ type: 'update', update: { step, fraction: Math.min(1, fraction), log } });

// The models also work outside our promises. Without this, an error there would look like waiting forever.
self.addEventListener('unhandledrejection', (event) => {
  reply({ type: 'failed', reason: 'failed', detail: String(event.reason) });
});

self.onmessage = async ({ data }: MessageEvent<Request>) => {
  try {
    const analysis = await analyse(data);
    const { left, right } = analysis.backing;
    reply({ type: 'done', analysis }, [left.buffer, right.buffer]);
  } catch (error) {
    const reason = error instanceof EngineError ? error.reason : 'failed';
    reply({ type: 'failed', reason, detail: String(error) });
  }
};

async function analyse({ audio, pitchModelUrl, allowSlow }: Request): Promise<Analysis> {
  // Separation falls back to WebAssembly by itself; the beat model runs on the providers from beatProviders.
  const providers = beatProviders(await hasWebGpu(navigator.gpu), allowSlow);
  report('tools', 0);
  const { separation, beats } = MODELS;
  const total = separation.bytes + beats.bytes;
  await removeOldModels().catch(() => {});
  const readSeparation = await prepareModel(separation, (n) => report('tools', n / total));
  const readBeats = await prepareModel(beats, (n) => report('tools', (separation.bytes + n) / total));

  report('tools', 1, { id: 'log.tools' });

  const { vocals, backing } = await separate(audio, readSeparation);
  report('separate', 1, { id: 'log.separated' });

  report('notes', 0);
  const { melody, tidied } = await findMelody(vocals, pitchModelUrl);
  report('notes', 1, { id: 'log.notes', values: { found: melody.length, tidied } });

  report('score', 0);
  const grid = await findBeats(audio, readBeats, providers);
  report('score', 1, { id: 'log.beat', values: { bpm: Math.round(grid.bpm), beats: grid.beatsPerBar } });
  return { melody, grid, backing };
}

async function separate({ left, right }: Stereo, readModel: () => Promise<ArrayBuffer>) {
  const demucs = new DemucsProcessor({ ort, onProgress: ({ progress }) => report('separate', progress) });
  report('separate', 0);
  await demucs.loadModel(await readModel());
  const { vocals } = await demucs.separate(left, right);
  await demucs.session?.release();
  return { vocals: toMono(vocals.left, vocals.right), backing: backingOf({ left, right }, vocals) };
}

async function findMelody(vocals: Float32Array, modelUrl: string): Promise<{ melody: SungNote[]; tidied: number }> {
  const frames: number[][] = [];
  const onsets: number[][] = [];
  const contours: number[][] = [];
  const addTo = (list: number[][], rows: number[][]) => {
    for (const row of rows) list.push(row);
  };
  await new BasicPitch(modelUrl).evaluateModel(
    halveSampleRate(vocals),
    (f, o, c) => {
      addTo(frames, f);
      addTo(onsets, o);
      addTo(contours, c);
    },
    (fraction) => report('notes', fraction),
  );
  return melodyFromPitch(frames, onsets, contours, vocals, {
    outputToNotesPoly,
    addPitchBendsToNoteEvents,
    noteFramesToTime,
  });
}

async function findBeats(
  audio: Stereo,
  readModel: () => Promise<ArrayBuffer>,
  executionProviders: ('webgpu' | 'wasm')[],
): Promise<BeatGrid> {
  const session = await ort.InferenceSession.create(await readModel(), { executionProviders });
  const beatSession: BeatSession = { run: (feeds) => session.run(feeds as Record<string, ort.Tensor>) };
  try {
    return await beatGrid(audio, beatSession, (data, dims) => new ort.Tensor('float32', data, dims));
  } finally {
    await session.release();
  }
}
