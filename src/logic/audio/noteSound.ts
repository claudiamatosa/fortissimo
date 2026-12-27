import { renderViolin } from './render';

const RATE = 22_050;
/** How long a note is heard when it is written, in seconds. */
const LASTS = 0.45;

/** Plays one note at a time, so that writing never works out the sound of the whole song again. */
export class NoteSound {
  private context?: AudioContext;
  private source?: AudioBufferSourceNode;

  /** `volume` is from 0 to 1. A new note ends the one before. */
  play(midi: number, volume: number) {
    this.context ??= new AudioContext();
    const { context } = this;
    // Closing while the sound is starting is an error in some browsers, and nothing waits for it.
    context.resume().catch(() => {});
    const samples = renderViolin([{ start: 0, end: LASTS, midi }], LASTS, RATE);
    const buffer = context.createBuffer(1, samples.length, RATE);
    buffer.copyToChannel(samples, 0);
    const gain = context.createGain();
    gain.gain.value = volume;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(gain).connect(context.destination);
    this.source?.stop();
    this.source = source;
    source.start();
  }

  close() {
    // A browser can refuse to close a sound that is closing anyway, such as Firefox once the page has moved on.
    this.context?.close().catch(() => {});
    this.context = undefined;
    this.source = undefined;
  }
}
