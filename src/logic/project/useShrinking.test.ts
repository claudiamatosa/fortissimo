import type { Stereo } from '@claudiamatosa/fortissimo-core/audio/types';
import { encodeWav } from '@claudiamatosa/fortissimo-core/audio/wav';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { sampleProject, sheetProject } from '@/test/projects';
import type { Library } from './library';
import type { Project } from './types';
import { useShrinking } from './useShrinking';

const wav = () => encodeWav(new Float32Array(8), new Float32Array(8), 44_100);
const ogg = (length = 10) => new TextEncoder().encode('OggS'.padEnd(length, '.')).buffer as ArrayBuffer;
const tick = () => act(async () => void (await new Promise((r) => setTimeout(r, 0))));

/** Compressing finishes when the test says so. */
function setUp(first?: Project, over: { sounds?: Library['sounds']; can?: boolean; isSaved?: boolean } = {}) {
  const jobs: { sound: Stereo; signal: AbortSignal; finish: (file?: ArrayBuffer) => void; fail: (e: Error) => void }[] =
    [];
  const compress = vi.fn(
    (sound: Stereo, signal: AbortSignal) =>
      new Promise<ArrayBuffer | undefined>((finish, fail) => jobs.push({ sound, signal, finish, fail })),
  );
  const library = {
    sounds: vi.fn<Library['sounds']>(over.sounds ?? (async () => ({ original: wav(), backing: wav() }))),
    shrink: vi.fn<Library['shrink']>(async () => true),
  };
  const tools = { canCompress: vi.fn(async () => over.can ?? true), compress };
  const done = vi.fn();
  const view = renderHook(
    ({ project, isSaved }) => useShrinking(library as unknown as Library, project, isSaved, done, tools),
    { initialProps: { project: first, isSaved: over.isSaved ?? true } },
  );
  return {
    ...view,
    jobs,
    library,
    tools,
    done,
    show: (project?: Project, isSaved = true) => view.rerender({ project, isSaved }),
  };
}
beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

test('compresses both recordings of a saved song, one after the other', async () => {
  const song = sampleProject();
  const { jobs, library, done } = setUp(song);
  await tick();
  expect(jobs.map((j) => j.sound)).toEqual([song.original]);
  jobs[0].finish(ogg());
  await tick();
  expect(library.shrink).toHaveBeenLastCalledWith('winter', { original: ogg() });
  expect(jobs[1].sound).toBe(song.backing);
  jobs[1].finish(ogg(12));
  await tick();
  expect(library.shrink).toHaveBeenLastCalledWith('winter', { backing: ogg(12) });
  expect(done).toHaveBeenCalled();
});

test('waits until the song is saved, and is not started again by changes to it', async () => {
  const song = sampleProject();
  const { jobs, show, library } = setUp(song, { isSaved: false });
  await tick();
  expect(library.sounds).not.toHaveBeenCalled();
  show(song);
  await tick();
  for (const title of ['A', 'B']) {
    show({ ...song, title }, false);
    show({ ...song, title }, true);
    await tick();
  }
  expect(jobs).toHaveLength(1);
  expect(jobs[0].signal.aborted).toBe(false);
});

test('never compresses twice', async () => {
  const { jobs } = setUp(sampleProject(), { sounds: async () => ({ original: ogg(), backing: wav() }) });
  await tick();
  expect(jobs).toHaveLength(1);
  expect(jobs[0].sound.left[0]).toBe(0.25);
});

test('keeps the WAV when the sound does not match, compressing fails, or there is no room', async () => {
  const { jobs, library } = setUp(sampleProject());
  await tick();
  jobs[0].finish(undefined);
  await tick();
  expect(library.shrink).not.toHaveBeenCalled();
  // One that fails says nothing about the other.
  jobs[1].fail(new Error('encoder'));
  await tick();
  expect(library.shrink).not.toHaveBeenCalled();

  const full = setUp(sampleProject({ id: 'b' }));
  full.library.shrink.mockRejectedValue(new DOMException('', 'QuotaExceededError'));
  await tick();
  full.jobs[0].finish(ogg());
  await tick();
  expect(full.jobs).toHaveLength(2);
});

test('stops when the song is closed or deleted, or another one is opened', async () => {
  const { jobs, library, show, unmount } = setUp(sampleProject({ id: 'a' }));
  await tick();
  show(sampleProject({ id: 'b' }));
  await tick();
  expect(jobs[0].signal.aborted).toBe(true);
  jobs[0].finish(ogg());
  await tick();
  expect(library.shrink).not.toHaveBeenCalled();
  expect(jobs).toHaveLength(2);
  show(undefined);
  expect(jobs[1].signal.aborted).toBe(true);
  show(sampleProject({ id: 'c' }));
  await tick();
  unmount();
  expect(jobs[2].signal.aborted).toBe(true);
});

test('leaves songs alone where the browser cannot compress, and asks only once', async () => {
  // Real stereo: the two sides differ.
  const stereo = { left: new Float32Array(8).fill(0.5), right: new Float32Array(8).fill(0.4) };
  const { library, tools, show, jobs } = setUp(sampleProject({ id: 'a', original: stereo, backing: stereo }), {
    can: false,
  });
  await tick();
  show(sampleProject({ id: 'b', original: stereo, backing: stereo }));
  await tick();
  expect(jobs).toHaveLength(0);
  expect(library.sounds).not.toHaveBeenCalled();
  expect(tools.canCompress).toHaveBeenCalledOnce();
});

test('keeps a piano that is the same on both sides once, where the browser cannot compress', async () => {
  const piano = Float32Array.from({ length: 8 }, (_, i) => i / 10);
  const song = sheetProject({ piano: true }, { backing: { left: piano, right: piano.slice() } });
  const { library, jobs } = setUp(song, { can: false, sounds: async () => ({ backing: wav() }) });
  await tick();
  expect(jobs).toHaveLength(0);
  expect(library.shrink).toHaveBeenCalledOnce();
  const [, { backing }] = library.shrink.mock.calls[0];
  expect(backing?.byteLength).toBe(44 + 2 * 8);
});

test('leaves a piano kept once as it is', async () => {
  const piano = new Float32Array(8);
  const song = sheetProject({ piano: true }, { backing: { left: piano, right: piano } });
  const { library } = setUp(song, {
    can: false,
    sounds: async () => ({ backing: encodeWav(piano, undefined, 44_100) }),
  });
  await tick();
  expect(library.shrink).not.toHaveBeenCalled();
});

test('leaves the piano of sheet music alone, as it is made again each time', async () => {
  const song = sheetProject({ piano: true }, { piano: [{ start: 0, length: 960, midi: 48 }] });
  const { jobs, library } = setUp(song);
  await tick();
  expect(jobs).toHaveLength(0);
  expect(library.shrink).not.toHaveBeenCalled();
});

test('has nothing to do for a violin part alone', async () => {
  const { jobs, tools } = setUp(sheetProject({ piano: false }));
  await tick();
  expect(jobs).toHaveLength(0);
  expect(tools.canCompress).not.toHaveBeenCalled();
});

test('tries again after the first save when the song was not there yet', async () => {
  const song = sampleProject();
  let isThere = false;
  const { jobs, show } = setUp(song, { sounds: async () => (isThere ? { original: wav() } : undefined) });
  await tick();
  expect(jobs).toHaveLength(0);
  isThere = true;
  show(song, false);
  show(song, true);
  await tick();
  expect(jobs).toHaveLength(1);
});
