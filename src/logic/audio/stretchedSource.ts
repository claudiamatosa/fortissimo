import { nextChange, type Pace, speedAt } from './pace';
import type { Track } from './player';
import { type Stretcher, stretcher } from './stretch';

/** Sound is made in portions of this length, and up to this far ahead, in seconds. */
const PORTION = 0.5;
const AHEAD = 3;
/** How often to look whether more is needed, in milliseconds. */
const CHECK_EVERY = 250;
/** Portions fade into each other for this long, so that no click is heard where they meet. */
const OVERLAP = 0.01;

interface Place {
  /** When to start, on the clock of the audio context. */
  when: number;
  /** Where in the recording, in seconds. */
  from: number;
  pace: Pace;
  /** Go back to the start of this part whenever its end is reached. */
  loop?: { from: number; to: number };
}

interface Run {
  at: number;
  seconds: number;
  samples: number;
  /** How many of the samples are made. */
  made: number;
  sound: Stretcher;
  /** Where in the recording the next run goes on, when the speed changes there. */
  next?: number;
  /** The end of the last portion, which fades into the next. */
  overlap?: Float32Array<ArrayBuffer>[];
}

/**
 * Plays a recording at another speed. The sound is made a few seconds ahead of time, because a stretched copy of a
 * whole song can take hundreds of megabytes.
 */
export class StretchedSource {
  private playing = new Set<AudioBufferSourceNode>();
  private timer: ReturnType<typeof setInterval>;
  /** One run through the recording, or through the part that repeats, as far as the speed stays the same. */
  private run: Run;

  constructor(
    private context: BaseAudioContext,
    private output: AudioNode,
    private track: Track,
    private place: Place,
  ) {
    this.run = this.begin(place.when, place.from);
    this.fill();
    this.timer = setInterval(() => this.fill(), CHECK_EVERY);
  }

  stop() {
    clearInterval(this.timer);
    for (const source of this.playing) source.stop();
    this.playing.clear();
  }

  private begin(at: number, from: number): Run {
    const { channels, sampleRate } = this.track;
    const { pace, loop } = this.place;
    const speed = speedAt(pace, from);
    const end = loop?.to ?? channels[0].length / sampleRate;
    const change = nextChange(pace, from);
    const seconds = Math.max(0, (Math.min(end, change) - from) / speed);
    const sound = stretcher(channels, sampleRate, speed, from);
    const next = change < end ? change : undefined;
    return { at, seconds, samples: Math.round(seconds * sampleRate), made: 0, sound, next };
  }

  private fill() {
    for (;;) {
      const { at, seconds, samples, made, next } = this.run;
      if (made >= samples) {
        const { loop } = this.place;
        const from = next ?? loop?.from;
        if (from === undefined) return;
        // Counted in seconds rather than samples, so that it never drifts from the other tracks.
        this.run = this.begin(at + seconds, from);
      }
      const { run } = this;
      const when = run.at + run.made / this.track.sampleRate;
      if (when > this.context.currentTime + AHEAD) return;
      this.portion(run, when);
    }
  }

  private portion(run: Run, at: number) {
    const { sampleRate } = this.track;
    const fade = Math.round(OVERLAP * sampleRate);
    const portion = Math.round(PORTION * sampleRate);
    const left = run.samples - run.made;
    // The last one takes what would be too short to stand alone.
    const isLast = left < 1.5 * portion;
    const length = isLast ? left : portion;
    const before = run.overlap;
    const fresh = run.sound.read(length + (isLast ? 0 : fade) - (before ? fade : 0));
    const sides = fresh.map((side, c) => {
      if (!before) return side;
      const joined = new Float32Array(fade + side.length);
      joined.set(before[c]);
      joined.set(side, fade);
      return joined;
    });
    run.overlap = sides.map((side) => side.slice(-fade));
    run.made += length;

    const buffer = new AudioBuffer({ numberOfChannels: sides.length, length: sides[0].length, sampleRate });
    for (const [c, side] of sides.entries()) {
      for (let i = 0; i < fade && i < side.length; i++) {
        if (before) side[i] *= i / fade;
        side[side.length - 1 - i] *= i / fade;
      }
      buffer.copyToChannel(side, c);
    }
    const source = new AudioBufferSourceNode(this.context, { buffer });
    source.connect(this.output);
    source.onended = () => this.playing.delete(source);
    // A busy page can be late. What should have been heard by now is left out, to stay in time.
    const { currentTime } = this.context;
    source.start(Math.max(at, currentTime), Math.max(0, currentTime - at));
    this.playing.add(source);
  }
}
