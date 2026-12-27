import { SAMPLE_RATE, type Stereo } from '@claudiamatosa/fortissimo-core/audio/types';
import { decodeOwnWav, encodeWav, rateOf } from '@claudiamatosa/fortissimo-core/audio/wav';
import { type Analysis, type Engine, EngineError, type LogEntry, STEPS, type Step } from '@/logic/engine/types';
import { readDetails } from '@/logic/project/readDetails';
import type { SheetReader } from '@/logic/sheet/types';
import { hostOf } from './address';
import type { ServerUpdate } from './client';
import { runOnServer } from './inWorker';
import type { Server } from './setting';

type Run = typeof runOnServer;

/** The engine of this device, or a server for the songs that ask for one. */
export const engineWithServer = (device: Engine, run: Run = runOnServer): Engine => ({
  speed: () => device.speed(),
  analyse: (audio, onUpdate, signal, options = {}) =>
    options.server
      ? analyseOn(options.server, run, audio, options.file, onUpdate, signal)
      : device.analyse(audio, onUpdate, signal, options),
});

async function analyseOn(
  server: Server,
  run: Run,
  audio: Stereo,
  chosen: File | undefined,
  ...[onUpdate, signal]: [Parameters<Engine['analyse']>[1], AbortSignal]
): Promise<Analysis> {
  const file = chosen ?? new File([encodeWav(audio.left, audio.right, SAMPLE_RATE)], 'recording.wav');
  let isSeparated = false;
  let step: Step = 'tools';
  const tell = (log: LogEntry) => onUpdate({ step, fraction: 1, log });
  const result = await run(
    server,
    'recording',
    [file],
    ({ sent, ...progress }: ServerUpdate) => {
      ({ step } = progress);
      const place = (STEPS as readonly Step[]).indexOf(step);
      // Steps can go by between two questions to the server, so what is finished is worked out from the step.
      if (place > STEPS.indexOf('separate') && !isSeparated) {
        isSeparated = true;
        tell({ id: 'log.separated' });
      }
      onUpdate({
        ...progress,
        ...(sent && { log: { id: 'log.sent', values: { name: file.name, host: hostOf(server.address) } } }),
      });
    },
    signal,
  );
  if (!result || !('backing' in result)) throw new EngineError('server-failed', 'No recording');
  const analysis = readAnalysis(result.notes, result.beats, result.backing, audio);
  step = 'score';
  if (!isSeparated) tell({ id: 'log.separated' });
  tell({ id: 'log.found', values: { found: analysis.melody.length } });
  const { bpm, beatsPerBar } = analysis.grid;
  tell({ id: 'log.beat', values: { bpm: Math.round(bpm), beats: beatsPerBar } });
  return analysis;
}

/** Checked in the same way as a file, because anything could be at that address. */
function readAnalysis(notes: unknown, beats: unknown, backing: ArrayBuffer, original: Stereo): Analysis {
  try {
    const { melody, grid } = readDetails({
      title: '',
      fileName: '',
      duration: original.left.length / SAMPLE_RATE,
      melody: notes,
      grid: beats,
      settings: { difficulty: 'Beginner', accompaniment: 'none', position: 0 },
    });
    return { melody, grid, backing: readBacking(new Uint8Array(backing), original.left.length) };
  } catch (error) {
    throw new EngineError('server-failed', String(error));
  }
}

const HEADER_BYTES = 44;
/** ffmpeg and a browser can differ by the silence that MP3 files start and end with, which is far less than this. */
const MOST_APART = SAMPLE_RATE;

/** The backing as long as the recording: a little is cut off or added at the end where they differ. */
function readBacking(wav: Uint8Array, length: number): Stereo {
  const word = (at: number) => String.fromCharCode(...wav.subarray(at, at + 4));
  const isOurs =
    wav.length >= HEADER_BYTES && (wav.length - HEADER_BYTES) % 4 === 0 && word(0) === 'RIFF' && word(36) === 'data';
  if (!isOurs || wav[22] !== 2 || wav[34] !== 16 || rateOf(wav) !== SAMPLE_RATE) throw new Error('Unexpected backing');
  const { left, right } = decodeOwnWav(wav);
  if (Math.abs(left.length - length) > MOST_APART) throw new Error('The backing has another length');
  return { left: fitted(left, length), right: fitted(right, length) };
}

function fitted(samples: Float32Array, length: number) {
  if (samples.length === length) return samples;
  const result = new Float32Array(length);
  result.set(samples.subarray(0, length));
  return result;
}

/** The reader of this device, or a server for the pages that ask for one. */
export const readerWithServer = (device: SheetReader, run: Run = runOnServer): SheetReader => ({
  async read(files, onUpdate, signal, server) {
    if (!server) return device.read(files, onUpdate, signal);
    const result = await run(
      server,
      'sheet',
      files,
      ({ step, fraction, pages, sending, queue }) => {
        if (step === 'readingTools') return onUpdate({ step: 'tools', done: fraction, total: 1, sending, queue });
        const done = step === 'pages' ? fraction : 1;
        onUpdate({ step: 'pages', done: Math.round(done * (pages ?? 0)), total: pages ?? 0 });
      },
      signal,
    );
    if (!result || !('musicXml' in result)) throw new EngineError('server-failed', 'No sheet music');
    // The words above the music are in the MusicXML already, so there is no layout to find them in.
    return result;
  },
});
