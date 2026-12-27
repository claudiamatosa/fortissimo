import { renderMetronome } from './render';

const RATE = 22_050;

interface CountIn {
  /** How many clicks. */
  beats: number;
  /** From one click to the next. */
  seconds: number;
  /** How loud, from 0 to 1. */
  level: number;
  /** As each click sounds, with its number from 1. */
  onBeat: (beat: number) => void;
  /** One beat after the last click, when the music begins. */
  onEnd: () => void;
}

/**
 * Clicks before the music, so that a player has time to get the bow ready. The first is the strong one, as at the
 * start of a bar. Gives back how to stop it, which ends the sound at once and calls nothing more.
 */
export function countIn({ beats, seconds, level, onBeat, onEnd }: CountIn): () => void {
  const context = new AudioContext();
  // Starting while the sound is closing is an error in some browsers, and nothing waits for it.
  context.resume().catch(() => {});
  const clicks = Array.from({ length: beats }, (_, i) => ({ time: i * seconds, strong: i === 0 }));
  const samples = renderMetronome(clicks, beats * seconds, RATE);
  const buffer = new AudioBuffer({ numberOfChannels: 1, length: samples.length, sampleRate: RATE });
  buffer.copyToChannel(samples as Float32Array<ArrayBuffer>, 0);
  const gain = new GainNode(context, { gain: level });
  const source = new AudioBufferSourceNode(context, { buffer });
  source.connect(gain);
  gain.connect(context.destination);
  source.start(0, 0);
  const timers = [
    ...clicks.map(({ time }, i) => setTimeout(() => onBeat(i + 1), time * 1000)),
    setTimeout(
      () => {
        close();
        onEnd();
      },
      beats * seconds * 1000,
    ),
  ];
  const close = () => {
    for (const timer of timers) clearTimeout(timer);
    // A browser can refuse to close a sound that is closing anyway.
    context.close().catch(() => {});
  };
  return close;
}
