// A file of its own: the security policy of the page refuses code inside an address.
import captureUrl from './capture.worklet.js?url&no-inline';
import { renderMetronome } from './render';

export type MicrophoneProblem = 'refused' | 'missing' | 'failed';

export class MicrophoneError extends Error {
  override name = 'MicrophoneError';

  constructor(readonly problem: MicrophoneProblem) {
    super(problem);
  }
}

/** One measure of clicks, as times in seconds. */
export interface ClickedMeasure {
  seconds: number;
  clicks: { time: number; strong: boolean }[];
}

interface RecorderOptions {
  measure: ClickedMeasure;
  /** How loud the clicks are, from 0 to 1. */
  volume: number;
  /** Music to play once, from the beginning of the measure that is counted. */
  along?: (sampleRate: number) => Float32Array;
  /** The next piece of sound. */
  onSound: (piece: Float32Array, sampleRate: number) => void;
  /** The microphone was taken away, such as by a call. */
  onEnd: () => void;
}

/** A moment for everything to start, in seconds. */
const SOON = 0.15;
/** How much of the sound before the first beat is kept, as people breathe in and begin early. In seconds. */
export const LEAD = 0.5;

/** Browsers change the sound for calls, which takes music apart. */
const AS_IT_IS = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };

async function openMicrophone() {
  if (!navigator.mediaDevices?.getUserMedia) throw new MicrophoneError('missing');
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: AS_IT_IS });
  } catch (error) {
    const name = (error as Error | undefined)?.name;
    if (name === 'NotAllowedError' || name === 'SecurityError') throw new MicrophoneError('refused');
    throw new MicrophoneError(name === 'NotFoundError' || name === 'OverconstrainedError' ? 'missing' : 'failed');
  }
}

/** Records one voice or instrument, after a measure of clicks that go on until the end. Nothing leaves the page. */
export class Recorder {
  private pieces: Float32Array[] = [];
  /** When the first piece was heard, on the clock of the sound. */
  private heardFrom?: number;
  private isOver = false;

  private constructor(
    private readonly context: AudioContext,
    private readonly stream: MediaStream,
    /** When the first beat is, after the measure that is counted. */
    private readonly firstBeat: number,
  ) {}

  /** Asks for the microphone, where the browser hasn't done that before. */
  static async start({ measure, volume, along, onSound, onEnd }: RecorderOptions): Promise<Recorder> {
    const stream = await openMicrophone();
    const context = new AudioContext();
    try {
      await context.resume();
      await context.audioWorklet.addModule(captureUrl);
      const capture = new AudioWorkletNode(context, 'capture', { numberOfOutputs: 0, channelCount: 1 });
      const { sampleRate } = context;
      const sound = renderMetronome(measure.clicks, measure.seconds, sampleRate);
      const buffer = new AudioBuffer({ length: sound.length, numberOfChannels: 1, sampleRate });
      buffer.copyToChannel(sound, 0);
      const clicks = new AudioBufferSourceNode(context, {
        buffer,
        loop: true,
        loopStart: 0,
        loopEnd: measure.seconds,
      });
      const gain = new GainNode(context, { gain: volume });
      clicks.connect(gain);
      gain.connect(context.destination);
      // Enough for a violin, at half the memory, as it can last as long as the song.
      const rate = sampleRate / 2;
      const music = along?.(rate);
      const lead = music?.length
        ? new AudioBuffer({ length: music.length, numberOfChannels: 1, sampleRate: rate })
        : undefined;
      if (lead) lead.copyToChannel(music as Float32Array<ArrayBuffer>, 0);
      const from = context.currentTime + SOON;
      const recorder = new Recorder(context, stream, from + measure.seconds);
      capture.port.onmessage = ({ data }: MessageEvent<{ piece: Float32Array; at: number }>) => {
        if (recorder.isOver) return;
        recorder.heardFrom ??= data.at;
        recorder.pieces.push(data.piece);
        onSound(data.piece, sampleRate);
      };
      for (const track of stream.getAudioTracks()) track.onended = onEnd;
      new MediaStreamAudioSourceNode(context, { mediaStream: stream }).connect(capture);
      clicks.start(from, 0);
      if (lead) {
        const source = new AudioBufferSourceNode(context, { buffer: lead });
        source.connect(context.destination);
        source.start(from, 0);
      }
      return recorder;
    } catch {
      for (const track of stream.getTracks()) track.stop();
      context.close().catch(() => {});
      throw new MicrophoneError('failed');
    }
  }

  /**
   * How long a click takes to be heard, and what is sung to it to arrive, in seconds. Not every browser says, and then
   * the rhythm is evened out later.
   */
  private get delay() {
    const [track] = this.stream.getAudioTracks();
    const { latency = 0 } = (track?.getSettings() ?? {}) as MediaTrackSettings & { latency?: number };
    return (this.context.outputLatency || this.context.baseLatency || 0) + latency;
  }

  /** Seconds from the first beat, as it is heard. Below 0 while counting. */
  get position() {
    return this.context.currentTime - this.firstBeat - (this.context.outputLatency || 0);
  }

  /** When the first sound came, in seconds from the first beat. */
  get soundFrom() {
    return (this.heardFrom ?? this.firstBeat) - this.firstBeat - this.delay;
  }

  /** Lets go of the microphone. The sound begins `LEAD` seconds before the first beat. */
  stop(): { sound: Float32Array; sampleRate: number } {
    const { sampleRate } = this.context;
    const { soundFrom } = this;
    this.close();
    const all = new Float32Array(this.pieces.reduce((sum, piece) => sum + piece.length, 0));
    let at = 0;
    for (const piece of this.pieces) {
      all.set(piece, at);
      at += piece.length;
    }
    const skip = Math.round((-LEAD - soundFrom) * sampleRate);
    if (skip >= 0) return { sound: all.slice(skip), sampleRate };
    const sound = new Float32Array(all.length - skip);
    sound.set(all, -skip);
    return { sound, sampleRate };
  }

  close() {
    if (this.isOver) return;
    this.isOver = true;
    for (const track of this.stream.getTracks()) track.stop();
    // A browser can refuse to close a sound that is closing anyway, such as Firefox once the page has moved on.
    this.context.close().catch(() => {});
  }
}

/** The same sound at the rate that songs are kept in. */
export async function atRate(sound: Float32Array, from: number, to: number): Promise<Float32Array> {
  if (from === to || !sound.length) return sound;
  const context = new OfflineAudioContext(1, Math.ceil((sound.length * to) / from), to);
  const buffer = context.createBuffer(1, sound.length, from);
  buffer.copyToChannel(sound as Float32Array<ArrayBuffer>, 0);
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(context.destination);
  source.start();
  return (await context.startRendering()).getChannelData(0);
}
