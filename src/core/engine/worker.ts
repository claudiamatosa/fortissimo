import './workerSetup';
import { addPitchBendsToNoteEvents, BasicPitch, noteFramesToTime, outputToNotesPoly } from '@spotify/basic-pitch';
import { DemucsProcessor } from 'demucs-web';
import * as ort from 'onnxruntime-web/webgpu';
import type { Stereo } from '@/core/audio/types';
import { SAMPLE_RATE } from '@/core/audio/types';
import { buildBeatGrid } from '@/core/score/beats';
import { cleanMelody, singleLine } from '@/core/score/melody';
import type { BeatGrid, SungNote } from '@/core/score/types';
import { detectBeats } from './beatModel';
import { beatProviders, hasWebGpu } from './hardware';
import { MODELS, prepareModel, removeOldModels } from './models';
import { halveSampleRate, toMono } from './signal';
import { type Analysis, EngineError, type FailureReason, type LogEntry, type Step, type Update } from './types';

/** A song is separated a part at a time, each in a worker of its own, then finished in one more. */
export type Request =
  | {
      type: 'separate';
      part: Stereo;
      /** The first part also downloads the beat model, so that the tools are all ready in one step. */
      first: boolean;
      /** Run on the processor when there is no graphics card: the person chose to wait. */
      allowSlow: boolean;
    }
  | { type: 'finish'; audio: Stereo; vocals: Stereo; pitchModelUrl: string; allowSlow: boolean };
export type Reply =
  | { type: 'update'; update: Update }
  | { type: 'separated'; vocals: Stereo }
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
    if (data.type === 'separate') {
      const vocals = await separatePart(data);
      reply({ type: 'separated', vocals }, [vocals.left.buffer, vocals.right.buffer]);
    } else {
      const analysis = await finish(data);
      const { left, right } = analysis.backing;
      reply({ type: 'done', analysis }, [left.buffer, right.buffer]);
    }
  } catch (error) {
    const reason = error instanceof EngineError ? error.reason : 'failed';
    reply({ type: 'failed', reason, detail: String(error) });
  }
};

/** Fails before any download when the song could only be read on a graphics card that isn't there. */
const providersFor = async (allowSlow: boolean) => beatProviders(await hasWebGpu(navigator.gpu), allowSlow);

async function separatePart({ part, first, allowSlow }: Extract<Request, { type: 'separate' }>): Promise<Stereo> {
  await providersFor(allowSlow);
  const { separation, beats } = MODELS;
  let readSeparation: () => Promise<ArrayBuffer>;
  if (first) {
    report('tools', 0);
    const total = separation.bytes + beats.bytes;
    await removeOldModels().catch(() => {});
    readSeparation = await prepareModel(separation, (n) => report('tools', n / total));
    await prepareModel(beats, (n) => report('tools', (separation.bytes + n) / total));
    report('tools', 1, { id: 'log.tools' });
  } else readSeparation = await prepareModel(separation, () => {});
  return separate(part, readSeparation);
}

async function finish({
  audio,
  vocals,
  pitchModelUrl,
  allowSlow,
}: Extract<Request, { type: 'finish' }>): Promise<Analysis> {
  const providers = await providersFor(allowSlow);
  const readBeats = await prepareModel(MODELS.beats, () => {});
  const backing = {
    left: audio.left.map((v, i) => v - vocals.left[i]),
    right: audio.right.map((v, i) => v - vocals.right[i]),
  };
  report('notes', 0);
  const { melody, tidied } = await findMelody(toMono(vocals.left, vocals.right), pitchModelUrl);
  if (melody.length < 8) throw new EngineError('no-melody');
  report('notes', 1, { id: 'log.notes', values: { found: melody.length, tidied } });

  report('score', 0);
  const grid = await findBeats(audio, readBeats, providers);
  report('score', 1, { id: 'log.beat', values: { bpm: Math.round(grid.bpm), beats: grid.beatsPerBar } });
  return { melody, grid, backing };
}

async function separate({ left, right }: Stereo, readModel: () => Promise<ArrayBuffer>): Promise<Stereo> {
  const demucs = new DemucsProcessor({ ort, onProgress: ({ progress }) => report('separate', progress) });
  report('separate', 0);
  await demucs.loadModel(await readModel());
  const { vocals } = await demucs.separate(left, right);
  await demucs.session?.release();
  return vocals;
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
  const events = outputToNotesPoly(frames, onsets, 0.5, 0.35, 8, true, 1100, 80);
  const detected = noteFramesToTime(addPitchBendsToNoteEvents(contours, events)).map((n) => ({
    start: n.startTimeSeconds,
    end: n.startTimeSeconds + n.durationSeconds,
    midi: n.pitchMidi,
    amplitude: n.amplitude,
  }));
  const line = singleLine(detected);
  const melody = cleanMelody(line, ({ start, end }) => {
    const part = vocals.subarray(Math.floor(start * SAMPLE_RATE), Math.ceil(end * SAMPLE_RATE));
    return Math.sqrt(part.reduce((sum, v) => sum + v * v, 0) / (part.length || 1));
  });
  return { melody, tidied: line.length - melody.length };
}

async function findBeats(
  { left, right }: Stereo,
  readModel: () => Promise<ArrayBuffer>,
  executionProviders: ('webgpu' | 'wasm')[],
): Promise<BeatGrid> {
  const session = await ort.InferenceSession.create(await readModel(), { executionProviders });
  const tensor = (data: Float32Array, dims: number[]) => new ort.Tensor('float32', data, dims);
  const { beats, downbeats } = await detectBeats(halveSampleRate(toMono(left, right)), session, tensor);
  await session.release();
  try {
    return buildBeatGrid(beats, downbeats, left.length / SAMPLE_RATE);
  } catch (error) {
    throw new EngineError('no-beat', String(error));
  }
}
