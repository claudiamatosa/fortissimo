import { expect, test } from 'vitest';
import { CAREFUL, CARELESS, type Singing, SUNG_RATE, sing, TUNES, type Tune, type Voice } from '@/test/sung';
import { notesIn } from './notes';
import { PitchFinder } from './pitch';

const listen = (sound: Float32Array, rate = SUNG_RATE) => {
  const finder = new PitchFinder(rate);
  finder.add(sound);
  return finder.heard;
};

/** The share of notes that are right, in order, and how many more there are than in the tune. */
function score(tunes: Tune[], voice: Voice, how: Singing) {
  let [right, all, more] = [0, 0, 0];
  tunes.forEach((tune, t) => {
    const sung = tune.notes.flatMap(([midi]) => (midi ? midi - (voice === 'man' ? 12 : 0) : []));
    const found = notesIn(listen(sing(tune, voice, how, 7 + t * 13))).map((n) => n.midi);
    const same = sung.map(() => new Array<number>(found.length + 1).fill(0));
    same.unshift(new Array(found.length + 1).fill(0));
    sung.forEach((midi, i) => {
      for (let j = 0; j < found.length; j++)
        same[i + 1][j + 1] = midi === found[j] ? same[i][j] + 1 : Math.max(same[i][j + 1], same[i + 1][j]);
    });
    right += same[sung.length][found.length];
    all += sung.length;
    more += found.length - sung.length;
  });
  return { right: right / all, more };
}

test.each([
  ['woman', CAREFUL, 0.97],
  ['man', CAREFUL, 0.97],
  ['hum', CAREFUL, 0.97],
  ['violin', CAREFUL, 0.97],
  ['woman', CARELESS, 0.93],
  ['man', CARELESS, 0.93],
  ['hum', CARELESS, 0.93],
  ['violin', CARELESS, 0.93],
  ['woman', { ...CARELESS, clicks: 0.05 }, 0.93],
] as [Voice, Singing, number][])(
  'hears a %s with %o',
  (voice, how, least) => {
    const { right, more } = score(TUNES, voice, how);
    expect(right).toBeGreaterThanOrEqual(least);
    expect(Math.abs(more)).toBeLessThanOrEqual(3);
  },
  30_000,
);

test('hears the same in pieces as all at once, at any rate', () => {
  const sound = sing(TUNES[0], 'woman', CAREFUL);
  const whole = listen(sound);
  const finder = new PitchFinder(SUNG_RATE);
  for (let at = 0; at < sound.length; at += 4711) finder.add(sound.subarray(at, at + 4711));
  expect(finder.heard.length).toBe(whole.length);
  whole.forEach(({ pitch }, i) => {
    expect(finder.heard[i].pitch).toBeCloseTo(pitch, 1);
  });
  const a4 = Float32Array.from({ length: 48_000 }, (_, i) => 0.2 * Math.sin((2 * Math.PI * 440 * i) / 48_000));
  expect(listen(a4, 48_000)[40].pitch).toBeCloseTo(69, 1);
}, 30_000);

const steady = (pitch: number, hundredths: number) => new Array(hundredths).fill({ pitch, level: 0.1 });
const silence = (hundredths: number) => new Array(hundredths).fill({ pitch: 0, level: 0 });

test('follows the key for a note between two pitches', () => {
  const key = { tonic: 2, minor: false, fifths: 2, scale: [2, 4, 6, 7, 9, 11, 1] };
  const heard = [...steady(62, 50), ...steady(60.55, 50), ...steady(62, 50), ...steady(64, 50), ...steady(62, 50)];
  expect(notesIn(heard, key).map((n) => n.midi)).toEqual([62, 61, 62, 64, 62]);
  const other = { tonic: 0, minor: false, fifths: 0, scale: [0, 2, 4, 5, 7, 9, 11] };
  expect(notesIn(heard, other).map((n) => n.midi)).toEqual([62, 60, 62, 64, 62]);
});

test('does not mind singing that is flat all the way through', () => {
  const heard = [60, 62, 64, 65].flatMap((midi) => steady(midi - 0.4, 50));
  expect(notesIn(heard).map((n) => n.midi)).toEqual([60, 62, 64, 65]);
});

test('joins the pieces of one note, and keeps the same note sung twice', () => {
  const once = [...steady(60, 50), ...silence(3), ...steady(60, 9), ...steady(64, 50)];
  expect(notesIn(once).map((n) => n.midi)).toEqual([60, 64]);
  const twice = [...steady(60, 50), ...silence(8), ...steady(60, 50)];
  expect(notesIn(twice)).toHaveLength(2);
});

test('finds nothing in silence or noise', () => {
  expect(notesIn([])).toEqual([]);
  expect(notesIn(listen(new Float32Array(SUNG_RATE)))).toEqual([]);
  let state = 1;
  const noise = Float32Array.from({ length: 2 * SUNG_RATE }, () => {
    state = (state * 1_664_525 + 1_013_904_223) >>> 0;
    return 0.05 * (state / 2 ** 31 - 1);
  });
  expect(notesIn(listen(noise)).length).toBeLessThan(3);
});

test('leaves out a squeak far from the notes around it, and keeps short notes near them', () => {
  const squeak = [...steady(69, 50), ...steady(80, 12), ...steady(67, 50)];
  expect(notesIn(squeak).map((n) => n.midi)).toEqual([69, 67]);
  const turn = [...steady(69, 50), ...steady(72, 12), ...steady(67, 50)];
  expect(notesIn(turn).map((n) => n.midi)).toEqual([69, 72, 67]);
});
