/** Half of each piece of sound, in seconds. Long enough to hold a whole wave of a low bass note. */
const HOP = 0.04;
/** How far a piece may move to find where the waves agree, in seconds. Further would be heard as out of time. */
const REACH = 0.01;
/** Samples skipped in the first, rough search. */
const ROUGH = 4;

/** Reads a recording at another speed without changing the pitch, from any place in it. */
export interface Stretcher {
  /** The next samples, for each channel. Silent after the end of the recording. */
  read: (samples: number) => Float32Array<ArrayBuffer>[];
}

/**
 * Lays short pieces of the recording over each other, closer together or further apart than they were. Each piece
 * starts where its waves agree best with the piece before (WSOLA), because otherwise they would cancel each other out.
 * At a speed of 1 the pieces follow each other exactly, so the recording comes out unchanged.
 */
export function stretcher(channels: Float32Array[], sampleRate: number, speed: number, from: number): Stretcher {
  const hop = Math.round(HOP * sampleRate);
  const reach = Math.round(REACH * sampleRate);
  const rise = Float32Array.from({ length: hop }, (_, i) => Math.sin(((i + 0.5) / hop) * (Math.PI / 2)) ** 2);
  const first = Math.round(from * sampleRate);
  const length = channels[0].length;
  const mix = (at: number) => {
    if (at < 0 || at >= length) return 0;
    let sum = 0;
    for (const channel of channels) sum += channel[at];
    return sum;
  };
  const wanted = new Float32Array(hop);
  const around = new Float32Array(hop + 2 * reach);

  /** The place near `ideal` whose sound is most like what came next in the recording at `next`. */
  const bestNear = (ideal: number, next: number) => {
    if (Math.abs(ideal - next) < 1) return next;
    for (let i = 0; i < hop; i++) wanted[i] = mix(next + i);
    for (let i = 0; i < around.length; i++) around[i] = mix(ideal - reach + i);
    const likeness = (offset: number) => {
      let product = 0;
      let energy = 1e-9;
      for (let i = 0; i < hop; i += ROUGH) {
        const sample = around[offset + i];
        product += wanted[i] * sample;
        energy += sample * sample;
      }
      return product / Math.sqrt(energy);
    };
    // Silence is alike everywhere, so the middle is the first to beat.
    let best = reach;
    let most = likeness(reach) + 1e-6;
    const consider = (offset: number) => {
      const value = likeness(offset);
      if (value > most) [best, most] = [offset, value];
    };
    for (let offset = 0; offset <= 2 * reach; offset += ROUGH) consider(offset);
    const rough = best;
    for (let offset = Math.max(0, rough - ROUGH + 1); offset < Math.min(2 * reach, rough + ROUGH); offset++)
      consider(offset);
    return ideal - reach + best;
  };

  let piece = 0;
  let before = first - hop;
  let ready: Float32Array[] = channels.map(() => new Float32Array(0));
  const nextPiece = () => {
    const next = before + hop;
    // A piece is loudest one hop after it starts, so that is the moment that has to be in time.
    const at = bestNear(Math.round(first + (piece + 1) * hop * speed - hop), next);
    const made = channels.map((channel) => {
      const out = new Float32Array(hop);
      for (let i = 0; i < hop; i++)
        out[i] = rise[i] * (channel[at + i] ?? 0) + (1 - rise[i]) * (channel[next + i] ?? 0);
      return out;
    });
    before = at;
    piece++;
    return made;
  };

  return {
    read(samples) {
      const out = channels.map(() => new Float32Array(samples));
      let filled = 0;
      while (filled < samples) {
        if (!ready[0].length) ready = nextPiece();
        const take = Math.min(samples - filled, ready[0].length);
        for (const [c, side] of out.entries()) side.set(ready[c].subarray(0, take), filled);
        ready = ready.map((side) => side.subarray(take));
        filled += take;
      }
      return out;
    },
  };
}
