/**
 * How fast a song plays along the way, where 1 is the speed of the song: each speed from a place on, in the seconds of
 * the song at its own speed. The first is from 0.
 */
export type Pace = { from: number; speed: number }[];

export const evenPace = (speed: number): Pace => [{ from: 0, speed }];

const lastFrom = (pace: Pace, place: number) =>
  Math.max(
    0,
    pace.findLastIndex(({ from }) => from <= place),
  );

export const speedAt = (pace: Pace, place: number) => pace[lastFrom(pace, place)].speed;

/** The next place where the speed changes, or Infinity. */
export const nextChange = (pace: Pace, place: number) => pace[lastFrom(pace, place) + 1]?.from ?? Infinity;

/** How long it takes to play up to a place, in seconds. */
export function timeAt(pace: Pace, place: number): number {
  let time = 0;
  for (const [i, { from, speed }] of pace.entries()) {
    const until = Math.min(place, pace[i + 1]?.from ?? Infinity);
    if (i > 0 && until <= from) break;
    time += (until - from) / speed;
  }
  return time;
}

/** The place that is reached after a time. The other way round from `timeAt`. */
export function placeAt(pace: Pace, time: number): number {
  let left = time;
  for (const [i, { from, speed }] of pace.entries()) {
    const long = ((pace[i + 1]?.from ?? Infinity) - from) / speed;
    if (left < long) return from + left * speed;
    left -= long;
  }
  return pace[0].from;
}
