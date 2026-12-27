// @vitest-environment node

import { encodeWav } from '@claudiamatosa/fortissimo-core/audio/wav';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { opusHeader, writeOgg } from '@/logic/audio/ogg';
import { mixedMeters, sheetProject } from '@/test/projects';
import { newSong } from './newSong';
import { withPianoBacking } from './piano';
import { ACCEPTED_FILES, openPracticeFile, savePracticeFile } from './practiceFile';
import { sheetSong } from './sheetSong';
import type { Project } from './types';

const project: Project = {
  id: 'original',
  title: 'Northbound',
  fileName: 'northbound.mp3',
  duration: 2 / 44100,
  melody: [{ start: 0, end: 1, midi: 64 }],
  grid: { beats: [0, 0.5, 1], beatsPerBar: 4, bpm: 120 },
  original: { left: new Float32Array([0.5, 0]), right: new Float32Array([0, 0.5]) },
  backing: { left: new Float32Array([0.25, 0]), right: new Float32Array([0, -0.25]) },
  settings: { difficulty: 'Expert', accompaniment: 'metronome', position: 12.5 },
  edits: {
    Expert: {
      past: [null],
      present: { notes: [{ start: 0, length: 4, midi: 64, marks: ['hold'], spans: {} }], rests: [], changes: 1 },
      future: [],
    },
  },
};

test('reopens a saved song with its music, audio, changes and place', async () => {
  const opened = await openPracticeFile(savePracticeFile(project));
  const { original, backing, ...rest } = opened;
  const { original: _o, backing: _b, ...expected } = project;
  expect(rest).toEqual({ ...expected, id: expect.any(String) });
  expect(rest.id).not.toBe('original');
  expect(backing?.right[1]).toBeCloseTo(-0.25, 3);
  expect(original?.left[0]).toBeCloseTo(0.5, 3);
});

test('keeps the piece that a song was made from, in a file that earlier versions can open', async () => {
  const { strFromU8, unzipSync } = await import('fflate');
  const version = async (file: Blob) =>
    JSON.parse(strFromU8(unzipSync(new Uint8Array(await file.arrayBuffer()))['project.json'])).version;
  const file = savePracticeFile(sheetProject({}, { starter: 'ode-to-joy' }));
  expect(await openPracticeFile(file)).toMatchObject({ starter: 'ode-to-joy' });
  expect(await version(file)).toBe(await version(savePracticeFile(sheetProject())));
});

test('rejects a file that is not a practice file', async () => {
  await expect(openPracticeFile(new Blob(['hello']))).rejects.toMatchObject({ reason: 'not-practice' });
});

test('rejects a practice file from a newer version', async () => {
  const { zipSync, strToU8 } = await import('fflate');
  const blob = new Blob([zipSync({ 'project.json': strToU8('{"version":99}') })]);
  await expect(openPracticeFile(blob)).rejects.toMatchObject({ reason: 'newer-practice' });
});

test('rejects files from when the app was called Counterpoint', async () => {
  const { strFromU8, strToU8, unzipSync, zipSync } = await import('fflate');
  const files = unzipSync(new Uint8Array(await savePracticeFile(project).arrayBuffer()));
  const details = { ...JSON.parse(strFromU8(files['project.json'])), version: 4 };
  const old = new Blob([zipSync({ ...files, 'project.json': strToU8(JSON.stringify(details)) })]);
  await expect(openPracticeFile(old)).rejects.toMatchObject({ reason: 'not-practice' });
  expect(ACCEPTED_FILES).toBe('.fortissimo');
});

test('opens files from before the metronome could play with the original', async () => {
  const { strFromU8, strToU8, unzipSync, zipSync } = await import('fflate');
  const files = unzipSync(new Uint8Array(await savePracticeFile(project).arrayBuffer()));
  const details = { ...JSON.parse(strFromU8(files['project.json'])), version: 5 };
  const old = new Blob([zipSync({ ...files, 'project.json': strToU8(JSON.stringify(details)) })]);
  expect((await openPracticeFile(old)).title).toBe('Northbound');
});

test('rejects a practice file without its audio', async () => {
  const { zipSync, strToU8 } = await import('fflate');
  const blob = new Blob([zipSync({ 'project.json': strToU8('{"version":5}') })]);
  await expect(openPracticeFile(blob)).rejects.toMatchObject({ reason: 'not-practice' });
});

/** A saved song with some of its parts replaced. */
async function tampered(parts: Record<string, Uint8Array>) {
  const { unzipSync, zipSync } = await import('fflate');
  const files = unzipSync(new Uint8Array(await savePracticeFile(project).arrayBuffer()));
  return new Blob([zipSync({ ...files, ...parts }) as Uint8Array<ArrayBuffer>]);
}

test('refuses details that the app could not have written', async () => {
  const { strToU8 } = await import('fflate');
  const { id: _, original: _o, backing: _b, ...details } = project;
  const grid = { ...project.grid, beats: [0, 1e-9] };
  const file = await tampered({ 'project.json': strToU8(JSON.stringify({ version: 5, ...details, grid })) });
  await expect(openPracticeFile(file)).rejects.toMatchObject({ reason: 'not-practice' });
});

test('refuses a recording that is cut short in the middle of a sample', async () => {
  const file = await tampered({ 'original.wav': new Uint8Array(47) });
  await expect(openPracticeFile(file)).rejects.toMatchObject({ reason: 'not-practice' });
});

test('never unpacks a part that is far larger than a song', async () => {
  // Zeros shrink to almost nothing, so this file is small until it is unpacked.
  const file = await tampered({ 'backing.wav': new Uint8Array(110_000_000) });
  await expect(openPracticeFile(file)).rejects.toMatchObject({ reason: 'not-practice' });
});

test('ignores anything else in the file', async () => {
  const file = await tampered({ '../../other.txt': new Uint8Array(4) });
  expect((await openPracticeFile(file)).title).toBe('Northbound');
});

test('does not read a file that is too big to be a song', async () => {
  const file = { size: 1e9, arrayBuffer: () => Promise.reject(new Error('was read')) } as unknown as Blob;
  await expect(openPracticeFile(file)).rejects.toMatchObject({ message: 'not-practice' });
});

test('refuses a file that has the same part twice', async () => {
  const { strFromU8, strToU8, zipSync } = await import('fflate');
  // Two names of the same length, so one can be changed into the other inside the finished file.
  const zip = zipSync({ 'original.wav': new Uint8Array(48), 'originaX.wav': new Uint8Array(48) }, { level: 0 });
  const doubled = strToU8(strFromU8(zip, true).replaceAll('originaX.wav', 'original.wav'), true);
  await expect(openPracticeFile(new Blob([doubled]))).rejects.toMatchObject({
    reason: 'not-practice',
    message: 'Error: original.wav is there twice',
  });
});

test('saves and opens a song from sheet music, with and without a piano part', async () => {
  for (const piano of [true, false]) {
    const song = sheetProject({ piano });
    const { id: _, ...opened } = await openPracticeFile(savePracticeFile(song));
    const { id: __, backing, ...expected } = song;
    expect({ ...opened, backing: undefined }).toEqual({ ...expected, backing: undefined });
    expect(opened.original).toBeUndefined();
    expect(Boolean(opened.backing)).toBe(piano);
  }
});

test('rejects a song from a recording without its recording', async () => {
  const { strFromU8, unzipSync, zipSync } = await import('fflate');
  const { 'original.wav': _, ...files } = unzipSync(new Uint8Array(await savePracticeFile(project).arrayBuffer()));
  expect(strFromU8(files['project.json'])).toContain('"version":6');
  await expect(openPracticeFile(new Blob([zipSync(files)]))).rejects.toMatchObject({ reason: 'not-practice' });
});

test('saves an imported song that was composed in the version that can read it', async () => {
  const { strFromU8, unzipSync } = await import('fflate');
  const versionOf = async (song: typeof project) =>
    JSON.parse(strFromU8(unzipSync(new Uint8Array(await savePracticeFile(song).arrayBuffer()))['project.json']))
      .version;
  const key = { ...project.edits!.Expert!.present!, key: { tonic: 2, minor: false, fifths: 2, scale: [] } };
  const composed = { ...project, edits: { Expert: { past: [null], present: key, future: [] } } };
  expect(await versionOf(project)).toBe(6);
  expect(await versionOf(composed)).toBe(7);
  expect(await versionOf({ ...project, takes: [] })).toBe(7);
});

test('saves and reopens songs in any time signature', async () => {
  for (const [beats, beatType] of [
    [3, 8],
    [9, 8],
    [7, 8],
    [3, 16],
    [17, 4],
  ] as const) {
    const sheet = { ...sheetProject().sheet!, meters: [{ measure: 0, beats, beatType }], notes: [] };
    const song = sheetSong({ score: sheet, piano: [] }, { title: 'Odd', fileName: 'odd.musicxml' });
    const opened = await openPracticeFile(savePracticeFile({ ...song, id: 'odd' }));
    expect(opened.sheet?.meters, `${beats}/${beatType}`).toEqual(sheet.meters);
  }
});

test.each([60, 20])('reopens sheet music as long as a song can be, at %i beats a minute', async (bpm) => {
  // Ten minutes exactly, ending inside a beat, with time for the last notes to ring.
  const measures = (bpm * 10 * 2) / 7;
  const score = mixedMeters({ meters: [{ measure: 0, beats: 7, beatType: 8 }], measures: Math.floor(measures), bpm });
  const song = sheetSong({ score, piano: [] }, { title: 'Long', fileName: 'long.musicxml' });
  const exact = { ...song, duration: 605 };
  expect((await openPracticeFile(savePracticeFile(song))).duration).toBe(song.duration);
  expect((await openPracticeFile(savePracticeFile(exact))).duration).toBe(605);
});

test('chooses the metronome when a saved song asks for a backing it does not have', async () => {
  const { backing: _, ...alone } = sheetProject();
  for (const accompaniment of ['backing', 'backing-metronome', 'original'] as const) {
    const saved = savePracticeFile({ ...alone, settings: { ...alone.settings, accompaniment } });
    expect((await openPracticeFile(saved)).settings.accompaniment, accompaniment).toBe('metronome');
  }
  expect((await openPracticeFile(savePracticeFile(project))).settings.accompaniment).toBe('metronome');
});

describe('compressed recordings', () => {
  const ogg = (seconds: number, fill = 1) =>
    writeOgg(
      Array.from({ length: seconds * 50 + 1 }, () => new Uint8Array([0xfc, fill])),
      opusHeader(312),
      seconds * 48_000,
    );
  const sounds = { original: ogg(1), backing: ogg(1, 2) };
  /** Stands for the decoder of the browser: the sound is the last byte of the file. */
  const decoding = (fail?: Error) =>
    vi.stubGlobal(
      'OfflineAudioContext',
      class {
        async decodeAudioData(bytes: ArrayBuffer) {
          if (fail) throw fail;
          return { getChannelData: () => new Float32Array([new Uint8Array(bytes).at(-1)! / 10]) };
        }
      },
    );
  const unpack = async (blob: Blob) => {
    const { unzipSync } = await import('fflate');
    return unzipSync(new Uint8Array(await blob.arrayBuffer()));
  };
  afterEach(() => vi.unstubAllGlobals());

  test('are copied unchanged into a file, and back', async () => {
    decoding();
    const blob = savePracticeFile(project, sounds);
    const files = await unpack(blob);
    expect(Object.keys(files).sort()).toEqual(['backing.opus', 'original.opus', 'project.json']);
    const opened = await openPracticeFile(blob);
    expect(new Uint8Array(opened.compressed!.original!)).toEqual(new Uint8Array(sounds.original));
    expect(new Uint8Array(opened.compressed!.backing!)).toEqual(new Uint8Array(sounds.backing));
    expect(opened.original?.left[0]).toBeCloseTo(0.1);
    expect(opened.backing?.left[0]).toBeCloseTo(0.2);
    expect(opened.edits).toEqual(project.edits);
    // Saved again before it is in the browser, as when there is no room for it.
    const again = await unpack(savePracticeFile(opened));
    expect(again['original.opus']).toEqual(new Uint8Array(sounds.original));
    expect(new TextDecoder().decode(again['project.json'])).not.toContain('compressed');
  });

  test('can be next to one that is still WAV', async () => {
    decoding();
    const wav = encodeWav(new Float32Array([0.5]), new Float32Array([0.5]), 44_100);
    const blob = savePracticeFile(project, { original: sounds.original, backing: wav });
    expect(Object.keys(await unpack(blob)).sort()).toEqual(['backing.wav', 'original.opus', 'project.json']);
    const opened = await openPracticeFile(blob);
    expect(Object.keys(opened.compressed!)).toEqual(['original']);
    expect(opened.backing?.left[0]).toBeCloseTo(0.25, 3);
  });

  test('are refused when they last longer than a song, before they are decoded', async () => {
    decoding(new Error('was decoded'));
    const file = savePracticeFile(project, { ...sounds, original: ogg(606) });
    await expect(openPracticeFile(file)).rejects.toMatchObject({ reason: 'not-practice' });
  });

  test('are refused when they are broken, or WAV in disguise', async () => {
    decoding();
    const { zipSync } = await import('fflate');
    const files = await unpack(savePracticeFile(project, sounds));
    for (const bad of [
      new Uint8Array(sounds.original.slice(0, -1)),
      new Uint8Array(encodeWav(new Float32Array(1), new Float32Array(1), 44_100)),
    ]) {
      const file = new Blob([zipSync({ ...files, 'original.opus': bad })]);
      await expect(openPracticeFile(file)).rejects.toMatchObject({ reason: 'not-practice' });
    }
  });

  test('are refused when the same recording is there in both formats', async () => {
    decoding();
    const { zipSync } = await import('fflate');
    const both = { ...(await unpack(savePracticeFile(project))), ...(await unpack(savePracticeFile(project, sounds))) };
    await expect(openPracticeFile(new Blob([zipSync(both)]))).rejects.toMatchObject({ reason: 'not-practice' });
  });

  test('say when this browser cannot play them', async () => {
    decoding(new DOMException('no', 'EncodingError'));
    await expect(openPracticeFile(savePracticeFile(project, sounds))).rejects.toMatchObject({ reason: 'sound' });
  });
});

test('leaves what is only about this browser out of files', async () => {
  const { strFromU8, unzipSync } = await import('fflate');
  const song = { ...project, copy: { at: 1 }, reminded: true, unkept: 'asking' as const };
  const files = unzipSync(new Uint8Array(await savePracticeFile(song).arrayBuffer()));
  const details = JSON.parse(strFromU8(files['project.json']));
  expect(details).not.toHaveProperty('copy');
  expect(details).not.toHaveProperty('reminded');
  expect(details).not.toHaveProperty('unkept');
});

describe('voices in a song that is written here', () => {
  const take = (id: string) => ({ id, start: 0, bpm: 84, lead: 0.5, notes: [{ start: 0, end: 1, midi: 62 }] });
  const wav = encodeWav(new Float32Array([0.5, 0]), undefined, 44_100);
  const song = { ...newSong('New song'), takes: [take('one'), take('two')], voices: { one: wav } };

  test('come back with their recording', async () => {
    const opened = await openPracticeFile(savePracticeFile(song));
    expect(opened.takes).toEqual(song.takes);
    expect(opened.voices).toEqual({ one: wav });
  });

  test('are read from the library when the song does not have them', async () => {
    const { voices: _, ...rest } = song;
    expect((await openPracticeFile(savePracticeFile(rest, {}, { two: wav }))).voices).toEqual({ two: wav });
  });

  test('that no recording asks for are left alone', async () => {
    const { strToU8, unzipSync, zipSync } = await import('fflate');
    const files = unzipSync(new Uint8Array(await savePracticeFile(song).arrayBuffer()));
    const more = new Blob([zipSync({ ...files, 'voice/other.wav': strToU8('x'), 'voice/../evil.wav': strToU8('x') })]);
    expect(Object.keys((await openPracticeFile(more)).voices!)).toEqual(['one']);
  });
});

/** Changes the size each part says it has, in the list at the end of a zip file. */
function claiming(zip: Uint8Array, size: number) {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  for (let at = 0; at < zip.length - 4; at++)
    if (view.getUint32(at, true) === 0x02014b50) view.setUint32(at + 24, size, true);
  return zip;
}

test('counts what parts take, not what they say they take', async () => {
  const { unzipSync, zipSync } = await import('fflate');
  const files = unzipSync(new Uint8Array(await savePracticeFile(project).arrayBuffer()));
  // Parts of 60 MB that say they have nothing. Three are more than all voices may take.
  const large = new Uint8Array(60_000_000);
  const voices = { 'voice/a.wav': large, 'voice/b.wav': large, 'voice/c.wav': large };
  const zip = claiming(zipSync({ ...files, ...voices }, { level: 0 }), 0);
  await expect(openPracticeFile(new Blob([zip as Uint8Array<ArrayBuffer>]))).rejects.toMatchObject({
    reason: 'not-practice',
    message: expect.stringContaining('wrong size'),
  });
});

test('refuses more voices than a song can have', async () => {
  const { zipSync } = await import('fflate');
  const voices = Object.fromEntries(Array.from({ length: 1001 }, (_, i) => [`voice/${i}.wav`, new Uint8Array(1)]));
  await expect(openPracticeFile(new Blob([zipSync(voices)]))).rejects.toMatchObject({
    message: expect.stringContaining('too many voices'),
  });
});

test('saves a piano that is the same on both sides once, and opens it with both', async () => {
  const { unzipSync } = await import('fflate');
  const piano = Float32Array.from({ length: 1000 }, (_, i) => Math.sin(i / 10) / 2);
  const song = { ...project, backing: { left: piano, right: piano } };
  const files = unzipSync(new Uint8Array(await savePracticeFile(song).arrayBuffer()));
  expect(files['backing.wav'].byteLength).toBe(44 + 2 * 1000);
  const opened = await openPracticeFile(savePracticeFile(song));
  expect(opened.backing?.right[100]).toBeCloseTo(piano[100], 3);
});

test('keeps the notes of a piano from sheet music in the file, and makes its sound again', async () => {
  const { unzipSync } = await import('fflate');
  const piano = [
    { start: 0, length: 960, midi: 48 },
    { start: 960, length: 1920, midi: 55 },
  ];
  const song = withPianoBacking({ ...sheetProject({ piano: false }), piano });
  expect(song.backing).toBeDefined();
  const files = unzipSync(new Uint8Array(await savePracticeFile(song).arrayBuffer()));
  expect(Object.keys(files)).toEqual(['project.json']);
  const opened = await openPracticeFile(savePracticeFile(song));
  expect(opened.piano).toEqual(song.piano);
  expect(opened.backing?.left).toEqual(song.backing?.left);
});

test('saves sheet music that slow movements make longer than ten minutes, and opens it again', async () => {
  const { strFromU8, unzipSync } = await import('fflate');
  const song = { ...sheetProject({ piano: false }), duration: 800 };
  const file = savePracticeFile(song);
  const { 'project.json': details } = unzipSync(new Uint8Array(await file.arrayBuffer()));
  // An older version of the app says that it is too old, instead of that the file is broken.
  expect(JSON.parse(strFromU8(details)).version).toBe(8);
  expect((await openPracticeFile(file)).duration).toBe(800);
});
