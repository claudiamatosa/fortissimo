import { afterEach, expect, test, vi } from 'vitest';
import { fakeAudio } from '@/test/fakeAudio';
import { evenPace, type Pace, timeAt } from './pace';
import { lazyTrack, Player } from './player';
import { renderViolin } from './render';
import { BRIGHTEST, toneStrength } from './sound';

const track = { channels: [new Float32Array(10)], sampleRate: 10 };
const setUp = () => {
  const audio = fakeAudio();
  const player = new Player({ violin: track, backing: track }, 10);
  player.setLevels({ violin: 1, backing: 0.5 });
  return { audio, player };
};
afterEach(() => vi.unstubAllGlobals());

test('starts every track together', async () => {
  const { audio, player } = setUp();
  await player.play();
  expect(audio.sounding).toHaveLength(2);
  expect(audio.sources[0]).toEqual(audio.sources[1]);
});

test('pauses and carries on from the same place', async () => {
  const { audio, player } = setUp();
  await player.play();
  audio.now = 3.05;
  player.pause();
  expect(player.position).toBeCloseTo(3);
  expect(audio.sounding).toHaveLength(0);
  audio.now = 60;
  expect(player.position).toBeCloseTo(3);
  await player.play();
  expect(audio.sounding[0].offset).toBeCloseTo(3);
});

test('stays silent when paused before the sound has started', async () => {
  const { audio, player } = setUp();
  const starting = player.play();
  player.pause();
  await starting;
  expect(player.playing).toBe(false);
  expect(audio.sounding).toHaveLength(0);
});

test('can be closed before the sound has started', async () => {
  const { audio, player } = setUp();
  const starting = player.play();
  player.close();
  await expect(starting).resolves.toBeUndefined();
  expect(audio.sounding).toHaveLength(0);
});

test('ignores the error some browsers give when closed while the sound is starting', async () => {
  const { player } = setUp();
  let refuse = (_: Error) => {};
  vi.stubGlobal(
    'AudioContext',
    class {
      resume = () => new Promise((_, reject) => (refuse = reject));
      close = async () => refuse(new Error('Closed before resume completed'));
    },
  );
  const starting = player.play();
  player.close();
  await expect(starting).resolves.toBeUndefined();
});

test('reports a sound that cannot start', async () => {
  const { player } = setUp();
  vi.stubGlobal(
    'AudioContext',
    class {
      resume = () => Promise.reject(new Error('No sound'));
    },
  );
  await expect(player.play()).rejects.toThrow('No sound');
});

test('does not start twice', async () => {
  const { audio, player } = setUp();
  await Promise.all([player.play(), player.play()]);
  expect(audio.sounding).toHaveLength(2);
});

test('keeps playing after moving to another place', async () => {
  const { audio, player } = setUp();
  await player.play();
  player.seek(7);
  await vi.waitFor(() => expect(audio.sounding).toHaveLength(2));
  expect(audio.sounding[0].offset).toBe(7);
});

test('stays within the song', () => {
  const { player } = setUp();
  player.seek(-5);
  expect(player.position).toBe(0);
  player.seek(50);
  expect(player.position).toBe(10);
});

test('starts again from the beginning after the end', async () => {
  const { audio, player } = setUp();
  player.seek(10);
  await player.play();
  expect(audio.sounding[0].offset).toBe(0);
});

test('loads a track only once it is heard, then joins in at the right place', async () => {
  const { audio } = setUp();
  const load = vi.fn(() => [new Float32Array(10)]);
  const player = new Player({ violin: track, backing: lazyTrack(10, load) }, 10);
  player.setLevels({ violin: 1 });
  await player.play();
  expect(audio.sounding).toHaveLength(1);
  expect(load).not.toHaveBeenCalled();

  audio.now = 4.05;
  player.setLevels({ violin: 1, backing: 0.5 });
  expect(load).toHaveBeenCalledOnce();
  expect(audio.sounding).toHaveLength(2);
  expect(audio.sounding[1].offset - (audio.sounding[1].at - audio.sounding[0].at)).toBeCloseTo(0);

  // Silent again, but still in step.
  player.setLevels({ violin: 1, backing: 0 });
  player.setLevels({ violin: 1, backing: 0.5 });
  expect(audio.gains.map((g) => g.level)).toEqual([1, 0.5]);
  expect(audio.sounding).toHaveLength(2);
  expect(load).toHaveBeenCalledOnce();
});

test('plays as music on an iPhone, so silent mode does not mute it', async () => {
  const { player } = setUp();
  const audioSession = { type: 'auto' };
  vi.stubGlobal('navigator', { audioSession });
  const types: string[] = [];
  const Context = AudioContext;
  vi.stubGlobal(
    'AudioContext',
    class extends Context {
      constructor() {
        super();
        types.push(audioSession.type);
      }
    },
  );
  await player.play();
  expect(types).toEqual(['playback']);
});

const clicks = vi.fn((pace: Pace) => ({
  channels: [new Float32Array(Math.ceil(timeAt(pace, 10) * 10))],
  sampleRate: 10,
}));
const song = { channels: [new Float32Array(10_000)], sampleRate: 1000 };
const setUpSong = () => {
  clicks.mockClear();
  const audio = fakeAudio();
  const player = new Player({ clicks, song }, 10);
  player.setLevels({ clicks: 1 });
  return { audio, player };
};

test('plays slower, and counts in the seconds of the song', async () => {
  const { audio, player } = setUpSong();
  player.setPace(evenPace(0.5));
  player.seek(2);
  await player.play();
  expect(clicks).toHaveBeenLastCalledWith(evenPace(0.5));
  // Two seconds into the song is four seconds into the slower clicks.
  expect(audio.sounding[0].offset).toBe(4);
  audio.now = 4.05;
  expect(player.position).toBeCloseTo(2 + 4 / 2);
});

test('changes speed while playing, from the same place', async () => {
  const { audio, player } = setUpSong();
  await player.play();
  audio.now = 3.05;
  player.setPace(evenPace(0.5));
  await vi.waitFor(() => expect(audio.sounding).toHaveLength(1));
  expect(audio.sounding[0].offset).toBeCloseTo(6);
  expect(player.playing).toBe(true);
});

test('stretches a recording, and plays it as it is at the normal speed', async () => {
  const { audio, player } = setUpSong();
  player.setLevels({ song: 1 });
  player.setPace(evenPace(0.5));
  await player.play();
  expect(audio.sounding.length).toBeGreaterThan(1);
  player.setPace(evenPace(1));
  await vi.waitFor(() => expect(audio.sounding).toHaveLength(1));
  player.pause();
  expect(audio.sounding).toHaveLength(0);
});

test('repeats a section without a gap, starting at its beginning', async () => {
  const { audio, player } = setUpSong();
  player.setLoop({ from: 2, to: 5 });
  await player.play();
  expect(audio.sounding[0]).toMatchObject({ offset: 2, loop: [2, 5] });
  audio.now = 1.05;
  expect(player.position).toBeCloseTo(3);
  // Three times round, and one second more.
  audio.now = 10.05;
  expect(player.position).toBeCloseTo(3);
  player.pause();
  player.setLoop(undefined);
  await player.play();
  expect(audio.sounding[0].loop).toBeUndefined();
});

test('repeats at another speed', async () => {
  const { audio, player } = setUpSong();
  player.setPace(evenPace(0.5));
  player.setLoop({ from: 2, to: 5 });
  await player.play();
  expect(audio.sounding[0]).toMatchObject({ offset: 4, loop: [4, 10] });
  audio.now = 7.05;
  expect(player.position).toBeCloseTo(2.5);
});

test('starts inside the section when the place is in it, and ignores one too short to hear', async () => {
  const { audio, player } = setUpSong();
  player.setLoop({ from: 2, to: 5 });
  player.seek(4);
  await player.play();
  expect(audio.sounding[0].offset).toBe(4);
  player.pause();
  player.setLoop({ from: 2, to: 2.01 });
  await player.play();
  expect(audio.sounding[0].loop).toBeUndefined();
});

test('gives a tone only to the tracks that have one', async () => {
  const { audio, player } = setUp();
  player.setTones({ violin: -12 });
  await player.play();
  expect(audio.filters).toEqual([{ strength: -12 }]);
  expect(audio.sounding).toHaveLength(2);
});

test('changes the tone while playing, without starting again', async () => {
  const { audio, player } = setUp();
  player.setTones({ violin: 0 });
  await player.play();
  player.setTones({ violin: 6 });
  expect(audio.filters).toEqual([{ strength: 6 }]);
  expect(audio.sources).toHaveLength(2);
});

test('keeps the tone at another speed', async () => {
  const { audio, player } = setUpSong();
  player.setTones({ clicks: 6 });
  await player.play();
  player.setPace(evenPace(0.5));
  await vi.waitFor(() => expect(audio.sounding).toHaveLength(1));
  expect(clicks).toHaveBeenLastCalledWith(evenPace(0.5));
  expect(audio.filters).toEqual([{ strength: 6 }]);
});

test('joins in at the right place when turned up from silence', async () => {
  const { audio } = setUp();
  const player = new Player({ violin: track, backing: track }, 10);
  player.setLevels({ violin: 0, backing: 0.5 });
  await player.play();
  expect(audio.sounding).toHaveLength(1);
  audio.now = 4;
  player.setLevels({ violin: 0.05, backing: 0.5 });
  const [backing, violin] = audio.sounding;
  expect(violin.offset - backing.offset).toBeCloseTo(violin.at - backing.at);
});

test('never distorts the violin alone, even at the brightest', () => {
  const notes = Array.from({ length: 34 }, (_, i) => ({ midi: 55 + i, start: i / 4, end: (i + 1) / 4 }));
  const peak = renderViolin(notes, 34 / 4, 22_050).reduce((most, v) => Math.max(most, Math.abs(v)), 0);
  expect(peak).toBeGreaterThan(0);
  expect(peak * 10 ** (toneStrength(BRIGHTEST) / 20)).toBeLessThan(0.9);
});

test('sends every sound through its tone and level, then one limit for all of them', async () => {
  const { audio, player } = setUp();
  player.setTones({ violin: 6 });
  await player.play();
  expect(audio.paths).toEqual([
    ['tone', 'level', 'limit', 'speakers'],
    ['level', 'limit', 'speakers'],
  ]);
});

test('follows a new speed along the way, and stays in time when a part with two speeds repeats', async () => {
  const { audio, player } = setUpSong();
  player.setPace([
    { from: 0, speed: 1 },
    { from: 4, speed: 0.5 },
  ]);
  player.setLoop({ from: 2, to: 6 });
  await player.play();
  // Two seconds at full speed, then two that take four.
  expect(audio.sounding[0]).toMatchObject({ offset: 2, loop: [2, 8] });
  audio.now = 1.05;
  expect(player.position).toBeCloseTo(3);
  audio.now = 4.05;
  expect(player.position).toBeCloseTo(5);
  audio.now = 7.05;
  expect(player.position).toBeCloseTo(3);
});
