import { SAMPLE_RATE, type Stereo } from '@claudiamatosa/fortissimo-core/audio/types';
import { decodeOwnWav } from '@claudiamatosa/fortissimo-core/audio/wav';
import { EngineError } from '@/logic/engine/types';
import { LONGEST_SAVED } from './decode';
import { OPUS_RATE, readOgg, writeOgg } from './ogg';

/** About a fifteenth of the size of WAV, and clear enough to practise with. */
const CONFIG = { codec: 'opus', sampleRate: OPUS_RATE, numberOfChannels: 2, bitrate: 96_000 };
/** Silence added at the end, so the last of the sound comes out of the encoder. It is cut off again. */
const TAIL = OPUS_RATE / 10;
const MOST_WAITING = 4;

const isOgg = (bytes: Uint8Array) => String.fromCharCode(...bytes.subarray(0, 4)) === 'OggS';

/** Whether a kept recording is compressed, rather than WAV. */
export const isCompressed = (recording: ArrayBuffer) => isOgg(new Uint8Array(recording, 0, 4));

/**
 * Whether this browser compresses without harm. It tries a low note first: the encoder in Safari 27 cuts the bass to
 * half, which the comparison notices, so songs there stay WAV.
 */
export async function canCompress(tryOut: typeof compress = compress): Promise<boolean> {
  if (typeof AudioEncoder === 'undefined') return false;
  try {
    if (!(await AudioEncoder.isConfigSupported(CONFIG)).supported) return false;
    const note = Float32Array.from(
      { length: SAMPLE_RATE },
      (_, i) => 0.3 * Math.sin((2 * Math.PI * 40 * i) / SAMPLE_RATE),
    );
    return (await tryOut({ left: note, right: note }, new AbortController().signal)) !== undefined;
  } catch {
    return false;
  }
}

/**
 * A recording as an Ogg Opus file. The result is opened again and compared first: undefined when it isn't the same
 * sound, so nobody loses a recording to a fault in an encoder.
 */
export async function compress(recording: Stereo, signal: AbortSignal): Promise<ArrayBuffer | undefined> {
  const sound = await resample(recording);
  signal.throwIfAborted();
  const packets: Uint8Array[] = [];
  let header: Uint8Array | undefined;
  let failure: unknown;
  const encoder = new AudioEncoder({
    output: (chunk, metadata) => {
      const packet = new Uint8Array(chunk.byteLength);
      chunk.copyTo(packet);
      packets.push(packet);
      const description = metadata?.decoderConfig?.description;
      if (description) header ??= copyOf(description);
    },
    error: (error) => {
      failure = error;
    },
  });
  try {
    encoder.configure(CONFIG);
    for (let at = 0; at < sound.length; at += OPUS_RATE) {
      const frames = Math.min(OPUS_RATE, sound.length - at);
      const data = new Float32Array(2 * frames);
      data.set(sound.getChannelData(0).subarray(at, at + frames));
      data.set(sound.getChannelData(1).subarray(at, at + frames), frames);
      const piece = new AudioData({
        format: 'f32-planar',
        sampleRate: OPUS_RATE,
        numberOfChannels: 2,
        numberOfFrames: frames,
        timestamp: (at / OPUS_RATE) * 1_000_000,
        data,
      });
      encoder.encode(piece);
      piece.close();
      // A long recording is fed in as fast as it is compressed, not all at once.
      while (encoder.state === 'configured' && encoder.encodeQueueSize > MOST_WAITING)
        await new Promise((resolve) => setTimeout(resolve, 5));
      signal.throwIfAborted();
      if (failure) throw failure;
    }
    await encoder.flush();
    signal.throwIfAborted();
    if (failure) throw failure;
  } finally {
    if (encoder.state !== 'closed') encoder.close();
  }
  if (!header) return undefined;
  const file = writeOgg(packets, header, sound.length - TAIL);
  const heard = await decodeSound(new Uint8Array(file));
  signal.throwIfAborted();
  return matches(recording, heard) ? file : undefined;
}

/** A recording as the app keeps it: WAV, or Ogg Opus, which the browser decodes. */
export async function decodeSound(bytes: Uint8Array): Promise<Stereo> {
  if (!isOgg(bytes)) return decodeOwnWav(bytes);
  // A small file can unpack to hours of sound.
  if (readOgg(bytes, LONGEST_SAVED).seconds > LONGEST_SAVED) throw new Error('This sound is too long');
  let audio: AudioBuffer;
  try {
    // Decoding takes the bytes away, so it gets its own.
    audio = await new OfflineAudioContext(2, 1, SAMPLE_RATE).decodeAudioData(bytes.slice().buffer as ArrayBuffer);
  } catch (error) {
    throw new EngineError('sound', String(error));
  }
  return { left: audio.getChannelData(0).slice(), right: audio.getChannelData(1).slice() };
}

/** Differences in length that come from changing the sample rate. */
const NEAR = 2;
/** So quiet that it is as good as silence: three steps of a 16-bit recording. */
const SILENT = 1e-4;
/** A second this quiet is a pause. Its hiss may change, and a little of the music next to it may spread into it. */
const HISS = 1e-3;
/** The most that may spread: twice what was measured after loud music that stops abruptly. */
const SPREAD = 5e-3;
/** A sample in five is enough to compare, and keeps the page responsive. */
const STRIDE = 5;

/** Whether two recordings are the same sound, apart from what compressing leaves out. Each second must match. */
export function matches(a: Stereo, b: Stereo): boolean {
  if (Math.abs(a.left.length - b.left.length) > NEAR) return false;
  return sameSide(a.left, b.left) && sameSide(a.right, b.right);
}

function sameSide(a: Float32Array, b: Float32Array) {
  const all = { aa: 0, bb: 0, ab: 0, n: 0 };
  const length = Math.min(a.length, b.length);
  for (let from = 0; from < length; from += SAMPLE_RATE) {
    let [aa, bb, ab, n] = [0, 0, 0, 0];
    for (let i = from; i < Math.min(length, from + SAMPLE_RATE); i += STRIDE) {
      aa += a[i] * a[i];
      bb += b[i] * b[i];
      ab += a[i] * b[i];
      n++;
    }
    // A last stretch of a few samples says little by itself; the whole still counts it.
    if (2 * STRIDE * n >= SAMPLE_RATE && !isSameSecond({ aa, bb, ab, n })) return false;
    all.aa += aa;
    all.bb += bb;
    all.ab += ab;
    all.n += n;
  }
  return isSame(all, 0.9, 1.25);
}

interface Sums {
  aa: number;
  bb: number;
  ab: number;
  n: number;
}

function isSameSecond(sums: Sums) {
  const before = Math.sqrt(sums.aa / sums.n);
  const after = Math.sqrt(sums.bb / sums.n);
  if (before < HISS) return after < SPREAD && after >= before / 2 - SILENT;
  return isSame(sums, 0.7, 2);
}

/** `alike` is the least correlation, and `louder` how much louder or quieter it may be. */
function isSame({ aa, bb, ab, n }: Sums, alike: number, louder: number) {
  const before = Math.sqrt(aa / n);
  const after = Math.sqrt(bb / n);
  if (before < SILENT) return after < 2 * SILENT;
  if (after === 0) return false;
  return ab / Math.sqrt(aa * bb) >= alike && after <= before * louder && after >= before / louder;
}

async function resample({ left, right }: Stereo) {
  const frames = Math.round((left.length * OPUS_RATE) / SAMPLE_RATE);
  const context = new OfflineAudioContext(2, frames + TAIL, OPUS_RATE);
  const buffer = context.createBuffer(2, left.length, SAMPLE_RATE);
  buffer.copyToChannel(left as Float32Array<ArrayBuffer>, 0);
  buffer.copyToChannel(right as Float32Array<ArrayBuffer>, 1);
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(context.destination);
  source.start();
  return context.startRendering();
}

const copyOf = (source: AllowSharedBufferSource) =>
  ArrayBuffer.isView(source)
    ? new Uint8Array(source.buffer, source.byteOffset, source.byteLength).slice()
    : new Uint8Array(source).slice();
