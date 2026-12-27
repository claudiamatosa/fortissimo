import { readFileSync } from 'node:fs';
import { remove } from '@claudiamatosa/fortissimo-core/score/edit';
import type { Score } from '@claudiamatosa/fortissimo-core/score/types';
import { act, screen as page, render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import english from '@/i18n/en.json';
import { I18nProvider } from '@/i18n/I18nProvider';
import { decodeSong } from '@/logic/audio/decode';
import { type Analysis, type Engine, EngineError, type Update } from '@/logic/engine/types';
import { EXAMPLE_ID } from '@/logic/project/example';
import type { Library } from '@/logic/project/library';
import { openPracticeFile, savePracticeFile } from '@/logic/project/practiceFile';
import { type ProjectStore, useProjectStore } from '@/logic/project/projectStore';
import type { Source } from '@/logic/project/sources';
import type { Project } from '@/logic/project/types';
import { makeScoresHere, makeScoresOn, type Server } from '@/logic/server/setting';
import type { SheetReader, SheetReading, SheetUpdate } from '@/logic/sheet/types';
import { download } from '@/shared/dom/download';
import { fakeFile } from '@/test/fakeFile';
import { bytes, musicXml, note, odeToJoy } from '@/test/musicXml';
import { sampleProject } from '@/test/projects';
import { savedSong } from '@/test/songs';
import { ProjectProvider } from './ProjectProvider';

vi.mock('@/logic/audio/decode', async (original) => ({ ...(await original()), decodeSong: vi.fn() }));
vi.mock('@/logic/project/practiceFile', () => ({
  FILE_ENDING: '.fortissimo',
  openPracticeFile: vi.fn(),
  savePracticeFile: vi.fn(() => new Blob()),
}));
vi.mock('@/shared/dom/download', () => ({ download: vi.fn() }));

const { melody, grid, backing: recorded } = sampleProject();
const backing = recorded!;
const source: Source = {
  title: 'Winter Song',
  fileName: 'Winter Song.mp3',
  load: async () => new ArrayBuffer(1),
};

/** A library in memory. */
function fakeLibrary(...songs: Project[]) {
  const kept = new Map(songs.map((song) => [song.id, song]));
  return {
    kept,
    list: vi.fn<Library['list']>(async () => [...kept.values()].map(({ id, title }) => savedSong({ id, title }))),
    open: vi.fn<Library['open']>(async (id) => kept.get(id)),
    save: vi.fn<Library['save']>(async (song) => void kept.set(song.id, song)),
    edit: vi.fn<Library['edit']>(async (id, details) => void kept.set(id, { ...kept.get(id)!, ...details })),
    copied: vi.fn<Library['copied']>(async () => {}),
    remove: vi.fn<Library['remove']>(async (id) => void kept.delete(id)),
    sounds: vi.fn<Library['sounds']>(async () => undefined),
    voices: vi.fn<Library['voices']>(async () => ({})),
    shrink: vi.fn<Library['shrink']>(async () => false),
  };
}

const answer = (name: string) => act(async () => page.getByRole('button', { name }).click());
const changeScore = (store: () => ProjectStore) =>
  act(async () => {
    const { score } = store().open!;
    store().changeScore(remove(score, score.notes[0]).score);
  });

/** An engine that waits for the test to say what happens. */
function setUp(library = fakeLibrary()) {
  const engine = {} as {
    update: (u: Update) => void;
    finish: (a: Analysis) => void;
    fail: (e: Error) => void;
    signal: AbortSignal;
    options?: Parameters<Engine['analyse']>[3];
  };
  const analyse: Engine['analyse'] = (_audio, update, signal, options) =>
    new Promise((finish, fail) => {
      Object.assign(engine, { update, finish, fail, signal, options });
      signal.addEventListener('abort', () => fail(signal.reason));
    });
  const engineLike: Engine = { speed: async () => 'slow', analyse };
  const reading = {} as {
    update: (u: SheetUpdate) => void;
    finish: (r: SheetReading) => void;
    fail: (e: Error) => void;
    signal: AbortSignal;
    files: File[];
    server?: Server;
  };
  const reader: SheetReader = {
    read: (files, update, signal, server) =>
      new Promise((finish, fail) => {
        Object.assign(reading, { update, finish, fail, signal, files, server });
        signal.addEventListener('abort', () => fail(signal.reason));
      }),
  };
  let store!: ProjectStore;
  const Page = () => {
    store = useProjectStore();
    return null;
  };
  const router = createMemoryRouter([
    {
      path: '*',
      element: (
        <ProjectProvider engine={engineLike} reader={reader} library={library}>
          <Page />
        </ProjectProvider>
      ),
    },
  ]);
  render(
    <I18nProvider locale="en" messages={english}>
      <RouterProvider router={router} />
    </I18nProvider>,
  );
  return {
    engine,
    reading,
    library,
    router,
    store: () => store,
    path: () => router.state.location.pathname,
    begin: () => act(async () => void store.process(source)),
  };
}
const closingWarns = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));

beforeEach(() => {
  vi.mocked(decodeSong).mockResolvedValue({ left: new Float32Array(44100 * 2), right: new Float32Array(44100 * 2) });
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.mocked(download).mockClear();
});

test('follows a song from import to review', async () => {
  const { begin, engine, library, store, path } = setUp();
  await begin();
  expect(path()).toBe('/processing');
  expect(store().job).toMatchObject({
    source,
    seconds: 2,
    log: [{ id: 'log.opened', values: { name: 'Winter Song.mp3', time: '0:02' } }],
  });

  act(() => engine.update({ step: 'separate', fraction: 0.5 }));
  act(() => engine.update({ step: 'separate', fraction: 1, log: { id: 'log.separated' } }));
  expect(store().job).toMatchObject({
    progress: { step: 'separate', fraction: 1 },
    log: [{ id: 'log.opened' }, { id: 'log.separated' }],
  });

  await act(async () => engine.finish({ melody, grid, backing }));
  // Ready, and waiting for the person, however quickly it was made.
  expect(path()).toBe('/processing');
  expect(store().job).toMatchObject({ ready: true });
  expect(store().open).toBeUndefined();
  await act(async () => store().practise());
  const { id } = store().open!.project;
  expect(path()).toBe(`/songs/${id}/practice`);
  expect(library.kept.get(id)).toMatchObject({ title: 'Winter Song' });
  expect(store().saving).toBe('saved');
  expect(store().job).toBeUndefined();
  expect(store().open).toMatchObject({
    project: { title: 'Winter Song', duration: 2, settings: { difficulty: 'Beginner' } },
  });
  expect(store().open!.musicXml).toContain('Winter Song');
});

test('opens the song with the details typed while it was made', async () => {
  const { begin, engine, library, store } = setUp();
  await begin();
  expect(store().job!.details).toEqual({ title: 'Winter Song' });
  const details = { title: 'Northbound', composer: 'Noor Haddad', link: 'https://example.org/northbound' };
  act(() => store().describeSong(details));
  expect(store().job!.details).toEqual(details);
  await act(async () => engine.finish({ melody, grid, backing }));
  await act(async () => store().practise());
  expect(store().open!.project).toMatchObject(details);
  expect(library.kept.get(store().open!.project.id)).toMatchObject(details);
});

test('keeps some name, and who wrote the sheet music, when those are left empty', async () => {
  const { store, reading } = setUp();
  await act(async () => void store().process(pdf()));
  act(() => store().describeSong({ title: '', link: 'https://example.org/ode' }));
  await act(async () => reading.finish({ musicXml: odeXml(), hardToRead: false }));
  await act(async () => store().practise());
  // The name in the sheet music, rather than the name of the file.
  expect(store().open!.project).toMatchObject({ title: 'Ode to Joy', link: 'https://example.org/ode' });
});

const printed = [
  {
    file: 1,
    page: 1,
    lines: [{ measure: 0, top: 0.2, bottom: 0.24, left: 0.1, right: 0.9 }],
    text: [
      { text: 'Sonatina in G', left: 0.4, top: 0.05, width: 0.2, height: 0.03 },
      { text: 'Anton Diabelli', left: 0.75, top: 0.1, width: 0.15, height: 0.012 },
    ],
  },
];
const untitled = () =>
  odeXml()
    .replace(/<work-title>[^<]*<\/work-title>/, '<work-title></work-title>')
    .replace(/<movement-title>[^<]*<\/movement-title>/, '');

test('fills in the name and composer printed on a PDF, where nothing was typed', async () => {
  const { store, reading } = setUp();
  await act(async () => void store().process(pdf()));
  await act(async () => reading.finish({ musicXml: untitled(), hardToRead: false, layout: printed }));
  expect(store().job!.details).toEqual({ title: 'Sonatina in G', composer: 'Anton Diabelli' });
  expect(store().job!.filledIn).toEqual({ title: 1, composer: 1 });
  await act(async () => store().practise());
  expect(store().open!.project).toMatchObject({ title: 'Sonatina in G', composer: 'Anton Diabelli' });
});

test('keeps what was typed for the name, and fills in only the composer', async () => {
  const { store, reading } = setUp();
  await act(async () => void store().process(pdf()));
  act(() => store().describeSong({ title: 'My piece' }));
  await act(async () => reading.finish({ musicXml: untitled(), hardToRead: false, layout: printed }));
  expect(store().job!.details).toEqual({ title: 'My piece', composer: 'Anton Diabelli' });
  expect(store().job!.filledIn).toEqual({ composer: 1 });
  act(() => store().describeSong({ title: 'My piece', composer: undefined }));
  await act(async () => store().practise());
  expect(store().open!.project.title).toBe('My piece');
  expect(store().open!.project.composer).toBeUndefined();
});

test('keeps the composer filled in as the reading ends, when the name typed at that moment comes with the details from before', async () => {
  const { store, reading } = setUp();
  await act(async () => void store().process(pdf()));
  await act(async () => reading.finish({ musicXml: untitled(), hardToRead: false, layout: printed }));
  // The form still had the details from before the music filled them in.
  act(() => store().describeSong({ title: 'My piece' }));
  expect(store().job!.details).toEqual({ title: 'My piece', composer: 'Anton Diabelli' });
  await act(async () => store().practise());
  expect(store().open!.project).toMatchObject({ title: 'My piece', composer: 'Anton Diabelli' });
});

test.each([
  [new EngineError('download'), 'download', true],
  [new EngineError('no-melody'), 'no-melody', false],
  [new Error('out of memory'), 'failed', true],
])('returns to import after %s', async (error, reason, canRetry) => {
  const { begin, engine, store, path } = setUp();
  await begin();
  await act(async () => engine.fail(error));
  expect(path()).toBe('/add');
  expect(store().job).toBeUndefined();
  expect(store().problem).toEqual({
    reason,
    retry: canRetry ? source : undefined,
    song: { title: 'Winter Song', step: 'tools' },
  });
});

test('keeps the slow way when trying again', async () => {
  const { engine, store } = setUp();
  expect(await store().speed()).toBe('slow');
  const slow = { ...source, allowSlow: true };
  await act(async () => void store().process(slow));
  expect(engine.options).toEqual({ allowSlow: true });
  await act(async () => engine.fail(new EngineError('download')));
  expect(store().problem).toEqual({ reason: 'download', retry: slow, song: { title: 'Winter Song', step: 'tools' } });
  expect(store().problem?.retry?.allowSlow).toBe(true);
});

test('says when the song itself cannot be read', async () => {
  vi.mocked(decodeSong).mockRejectedValue(new EngineError('unreadable'));
  const { begin, store } = setUp();
  await begin();
  expect(store().problem).toEqual({
    reason: 'unreadable',
    retry: undefined,
    song: { title: 'Winter Song', step: 'tools' },
  });
});

test('lets go of a score that is ready when the page is left without practising', async () => {
  const { begin, engine, store, path } = setUp();
  await begin();
  await act(async () => engine.finish({ melody, grid, backing }));
  await act(async () => store().leaveNaming());
  expect(path()).toBe('/add');
  expect(store().job).toBeUndefined();
  expect(store().open).toBeUndefined();
});

test('cancels when the processing page is left, without calling it a problem', async () => {
  const { begin, engine, router, store } = setUp();
  await begin();
  await act(() => router.navigate('/'));
  expect(engine.signal.aborted).toBe(true);
  expect(store().job).toBeUndefined();
  act(() => engine.update({ step: 'notes', fraction: 1 }));
  expect(store()).toMatchObject({ job: undefined, problem: undefined, open: undefined });
});

test('warns before closing the window only when there is something to lose', async () => {
  const { begin, router } = setUp();
  expect(closingWarns()).toBe(false);
  await begin();
  expect(closingWarns()).toBe(true);
  await act(() => router.navigate('/'));
  expect(closingWarns()).toBe(false);
});

test('opens a file straight into practice, and keeps it', async () => {
  vi.mocked(openPracticeFile).mockResolvedValue(sampleProject());
  const { library, store, path } = setUp();
  await act(() => store().openFile(new File([], 'a.fortissimo')));
  expect(path()).toBe('/songs/winter/practice');
  expect(store().open).toMatchObject({ project: { title: 'Winter Song' } });
  expect(library.kept.has('winter')).toBe(true);
});

test('keeps the link to an opened file, and says once that the song was added', async () => {
  vi.mocked(openPracticeFile).mockResolvedValue(sampleProject());
  const link = { kind: 'file', name: 'a.fortissimo' } as unknown as FileSystemFileHandle;
  const { library, store } = setUp();
  await act(() => store().openFile(new File([], 'a.fortissimo'), link));
  expect(store().open!.project.copy).toMatchObject({ file: link });
  expect(library.kept.get('winter')!.copy).toMatchObject({ file: link });
  expect(store().opened).toEqual({ id: 'winter', linked: true });
  act(() => store().dismissOpened());
  expect(store().opened).toBeUndefined();
});

test('opens a file without a link where the browser has none to give', async () => {
  vi.mocked(openPracticeFile).mockResolvedValue(sampleProject());
  const { store } = setUp();
  await act(() => store().openFile(new File([], 'a.fortissimo')));
  expect(store().open!.project.copy).not.toHaveProperty('file');
  expect(store().opened).toEqual({ id: 'winter', linked: false });
});

test('stays on import when a practice file cannot be opened', async () => {
  vi.mocked(openPracticeFile).mockRejectedValue(new EngineError('not-practice'));
  const { store, path } = setUp();
  await act(() => store().openFile(new File([], 'a.fortissimo')));
  expect(path()).toBe('/add');
  expect(store().problem).toEqual({ reason: 'not-practice' });
});

test('rewrites the score for a new difficulty, but not for other settings', async () => {
  vi.mocked(openPracticeFile).mockResolvedValue(sampleProject());
  const { store } = setUp();
  await act(() => store().openFile(new File([], 'a.fortissimo')));
  const { score } = store().open!;
  act(() => store().changeSettings({ accompaniment: 'none' }));
  expect(store().open!.project.settings).toEqual({ difficulty: 'Beginner', accompaniment: 'none', position: 0 });
  expect(store().open!.score).toBe(score);
  act(() => store().changeSettings({ difficulty: 'Expert' }));
  expect(store().open!.score).not.toBe(score);
});

test('saves the open song to the computer', async () => {
  const { store } = setUp(fakeLibrary(sampleProject()));
  await act(async () => store().saveFile());
  expect(download).not.toHaveBeenCalled();
  await act(() => store().openSong('winter'));
  await act(async () => store().saveFile());
  expect(download).toHaveBeenCalledWith('winter-song.fortissimo', expect.any(Blob));
  expect(savePracticeFile).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'winter' }), undefined, {});
});

test('writes over the file that a song was opened from', async () => {
  vi.mocked(openPracticeFile).mockResolvedValue(sampleProject());
  const { link, written } = fakeFile();
  const { store } = setUp();
  await act(() => store().openFile(new File([], 'a.fortissimo'), link));
  const { score } = store().open!;
  act(() => store().changeScore(remove(score, score.notes[0]).score));
  expect(store().open!.project.copy).toMatchObject({ changed: true, file: link });
  await act(async () => store().saveFile());
  expect(written).toHaveLength(1);
  expect(store().open!.project.copy).toEqual({ at: expect.any(Number), file: link });
  expect(download).not.toHaveBeenCalled();
});

test('asks where to save a song once, and writes to that file from then on', async () => {
  const { link, written } = fakeFile();
  const picker = vi.fn(async () => link);
  vi.stubGlobal('showSaveFilePicker', picker);
  const { store } = setUp(fakeLibrary(sampleProject()));
  await act(() => store().openSong('winter'));
  await act(async () => store().saveFile());
  expect(picker).toHaveBeenCalledWith(expect.objectContaining({ suggestedName: 'winter-song.fortissimo' }));
  expect(store().open!.project.copy).toEqual({ at: expect.any(Number), file: link });
  await act(async () => store().saveFile());
  expect(picker).toHaveBeenCalledOnce();
  expect(written).toHaveLength(2);
});

test('changes nothing when the window for saving is closed', async () => {
  vi.stubGlobal('showSaveFilePicker', async () => {
    throw new DOMException('closed', 'AbortError');
  });
  const { store } = setUp(fakeLibrary(sampleProject()));
  await act(() => store().openSong('winter'));
  await act(async () => store().saveFile());
  expect(store().open!.project.copy).toBeUndefined();
  expect(store().fileSaving).toBeUndefined();
});

test('says when a file couldn’t be written, and asks where to save the next time', async () => {
  vi.mocked(openPracticeFile).mockResolvedValue(sampleProject());
  const broken = fakeFile({ full: true });
  const fresh = fakeFile();
  const picker = vi.fn(async () => fresh.link);
  vi.stubGlobal('showSaveFilePicker', picker);
  const { store } = setUp();
  await act(() => store().openFile(new File([], 'a.fortissimo'), broken.link));
  const { score } = store().open!;
  act(() => store().changeScore(remove(score, score.notes[0]).score));
  await act(async () => store().saveFile());
  expect(store().fileSaving).toBe('failed');
  expect(store().open!.project.copy).toEqual({ at: expect.any(Number), changed: true });
  await act(async () => store().saveFile());
  expect(picker).toHaveBeenCalledOnce();
  expect(store().fileSaving).toBeUndefined();
  expect(store().open!.project.copy).toEqual({ at: expect.any(Number), file: fresh.link });
  expect(fresh.written).toHaveLength(1);
});

test('saves a file once when it is asked for again before it is done', async () => {
  const { link, written } = fakeFile();
  let choose = (_: FileSystemFileHandle) => {};
  const picker = vi.fn(
    () =>
      new Promise<FileSystemFileHandle>((resolve) => {
        choose = resolve;
      }),
  );
  vi.stubGlobal('showSaveFilePicker', picker);
  const { store } = setUp(fakeLibrary(sampleProject()));
  await act(() => store().openSong('winter'));
  let saves: Promise<boolean>[] = [];
  await act(async () => {
    saves = [store().saveFile(), store().saveFile()];
  });
  expect(store().fileSaving).toBe('saving');
  await act(async () => {
    choose(link);
    await Promise.all(saves);
  });
  expect(store().fileSaving).toBeUndefined();
  expect(picker).toHaveBeenCalledOnce();
  expect(written).toHaveLength(1);
});

test('has nothing to save for the example of a walkthrough', async () => {
  vi.stubGlobal('fetch', async () => new Response(readFileSync('src/logic/pieces/music/ode-to-joy.mxl')));
  const { store, router } = setUp();
  await act(() => router.navigate('/songs/example/practice'));
  await act(() => store().openSong(EXAMPLE_ID));
  vi.unstubAllGlobals();
  expect(store().open!.project.title).toBe('Ode to Joy');
  await act(async () => store().saveFile());
  expect(download).not.toHaveBeenCalled();
});

test('unlinks a song when a copy of it is downloaded from the list', async () => {
  vi.mocked(openPracticeFile).mockResolvedValue(sampleProject());
  const { link } = fakeFile();
  const { store } = setUp();
  await act(() => store().openFile(new File([], 'a.fortissimo'), link));
  await act(() => store().saveCopy('winter'));
  expect(store().open!.project.copy).toEqual({ at: expect.any(Number) });
});

test('saves a copy of a song from the list, without opening it', async () => {
  const library = fakeLibrary(sampleProject());
  const { store } = setUp(library);
  await act(() => store().saveCopy('winter'));
  expect(download).toHaveBeenCalledExactlyOnceWith('winter-song.fortissimo', expect.any(Blob));
  expect(library.sounds).toHaveBeenCalledWith('winter');
  expect(library.open).toHaveBeenCalledWith('winter', { isOpening: false });
  expect(store().open).toBeUndefined();
  await act(() => store().saveCopy('gone'));
  expect(download).toHaveBeenCalledOnce();
});

test('saves the recordings to the computer as the browser keeps them', async () => {
  const library = fakeLibrary(sampleProject());
  const { store } = setUp(library);
  await act(() => store().openSong('winter'));
  const sounds = { original: new ArrayBuffer(3) };
  library.sounds.mockResolvedValue(sounds);
  await act(async () => store().saveFile());
  expect(savePracticeFile).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'winter' }), sounds, {});
});

test('still saves the song to the computer when the storage of the browser is blocked', async () => {
  const library = fakeLibrary(sampleProject());
  const { store } = setUp(library);
  await act(() => store().openSong('winter'));
  library.sounds.mockRejectedValue(new Error('blocked'));
  vi.mocked(download).mockClear();
  await act(async () => store().saveFile());
  expect(download).toHaveBeenCalledOnce();
  expect(savePracticeFile).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'winter' }), undefined, {});
});

test('opens a saved song without saving it again', async () => {
  const { library, store } = setUp(fakeLibrary(sampleProject()));
  await act(async () => void (await Promise.all([store().openSong('winter'), store().openSong('winter')])));
  expect(store().open!.project.title).toBe('Winter Song');
  expect(library.open).toHaveBeenCalledOnce();
  expect(library.save).not.toHaveBeenCalled();
  expect(closingWarns()).toBe(false);
});

test.each([async () => undefined, async () => Promise.reject(new Error('blocked'))])(
  'goes to the songs when one cannot be found',
  async (open) => {
    const library = fakeLibrary();
    library.open.mockImplementation(open);
    const { router, store, path } = setUp(library);
    await act(() => router.navigate('/songs/gone/edit'));
    await act(() => store().openSong('gone'));
    expect(path()).toBe('/');
    expect(store().problem).toEqual({ reason: 'song-not-found' });
  },
);

test('shows only the last song asked for', async () => {
  const library = fakeLibrary(sampleProject({ id: 'a' }), sampleProject({ id: 'b' }));
  let finishA!: () => void;
  library.open.mockImplementationOnce(
    () => new Promise((resolve) => (finishA = () => resolve(sampleProject({ id: 'a' })))),
  );
  const { store } = setUp(library);
  act(() => void store().openSong('a'));
  await act(() => store().openSong('b'));
  await act(async () => finishA());
  expect(store().open!.project.id).toBe('b');
});

test('changes, undoes, redoes and resets one difficulty, saving each step', async () => {
  const { library, store } = setUp(fakeLibrary(sampleProject()));
  await act(() => store().openSong('winter'));
  const count = () => store().open!.score.notes.length;
  const all = count();
  act(() => store().undo());
  expect(library.save).not.toHaveBeenCalled();

  await act(async () => store().changeScore(remove(store().open!.score, store().open!.score.notes[0]).score));
  expect(store().open).toMatchObject({ changes: 1, canUndo: true, canRedo: false });
  expect(count()).toBe(all - 1);
  expect(store().open!.musicXml).toContain('<rest/>');
  expect(library.kept.get('winter')!.edits?.Beginner?.present?.changes).toBe(1);

  act(() => store().changeSettings({ difficulty: 'Intermediate' }));
  expect(store().open).toMatchObject({ changes: 0, canUndo: false });
  act(() => store().changeSettings({ difficulty: 'Beginner' }));
  act(() => store().undo());
  expect(store().open).toMatchObject({ changes: 0, canUndo: false, canRedo: true });
  expect(count()).toBe(all);
  act(() => store().redo());
  expect(count()).toBe(all - 1);
  await act(async () => store().resetScore());
  expect(store().open).toMatchObject({ changes: 0, canUndo: true });
  expect(count()).toBe(all);
});

test('lists, renames and deletes songs, including the open one', async () => {
  const { store } = setUp(fakeLibrary(sampleProject({ id: 'a' }), sampleProject({ id: 'b' })));
  await act(() => store().openSong('a'));
  await act(() => store().readSongs());
  expect(store().songs).toHaveLength(2);
  await act(() => store().editSong('a', { title: 'Slow', composer: 'Noor Haddad' }));
  expect(store().songs![0].title).toBe('Slow');
  expect(store().open!.project).toMatchObject({ title: 'Slow', composer: 'Noor Haddad' });
  await act(() => store().deleteSong('b'));
  expect(store().open).toBeDefined();
  await act(() => store().deleteSong('a'));
  expect(store().songs).toEqual([]);
  expect(store().open).toBeUndefined();
});

test('warns while a song is not saved, and tries again after another is deleted', async () => {
  const library = fakeLibrary(sampleProject({ id: 'old' }));
  const save = library.save.getMockImplementation()!;
  library.save.mockRejectedValue(new DOMException('', 'QuotaExceededError'));
  vi.mocked(openPracticeFile).mockResolvedValue(sampleProject());
  const { store, begin, path } = setUp(library);
  await act(() => store().openFile(new File([], 'a.fortissimo')));
  // The file still has everything, so nothing would be lost yet.
  expect(closingWarns()).toBe(false);
  await changeScore(store);
  expect(store().saving).toBe('no-space');
  expect(closingWarns()).toBe(true);

  // Starting another song would lose this one.
  await begin();
  await answer('Stay');
  await act(async () => void store().openFile(new File([], 'b.fortissimo')));
  await answer('Stay');
  expect(path()).toBe('/songs/winter/practice');
  expect(store().job).toBeUndefined();

  library.save.mockImplementation(save);
  await act(() => store().deleteSong('old'));
  expect(store().saving).toBe('saved');
  expect(store().songs!.map((s) => s.id)).toEqual(['winter']);
});

test('rearranges the recordings only when asked, and only when the cuts change', async () => {
  const side = () => new Float32Array(44100 * 16).fill(0.5);
  const song = sampleProject({ original: { left: side(), right: side() }, backing: { left: side(), right: side() } });
  const { store } = setUp(fakeLibrary(song));
  await act(() => store().openSong('winter'));
  const change = (score: Partial<Score>) => act(() => store().changeScore({ ...store().open!.score, ...score }));
  change({ signs: { 0: ['repeat-end'] } });
  expect(store().open).toMatchObject({ leavesRecording: true, performance: { duration: 16 } });
  expect(store().open!.tracks.backing).toBe(song.backing);

  act(() => store().changeSettings({ followScore: true }));
  expect(store().open!.performance.duration).toBe(18);
  const { tracks } = store().open!;
  expect(tracks.backing?.left).toHaveLength(44100 * 18);
  expect(tracks.backing).toBe(tracks.backing);

  change({ notes: store().open!.score.notes.slice(1) });
  expect(store().open!.tracks).toBe(tracks);
  change({ signs: {} });
  expect(store().open!.tracks.backing).toBe(song.backing);
});

const sheet = (fileName: string, file: () => ArrayBuffer): Source => ({
  title: fileName.replace(/\.\w+$/, ''),
  fileName,
  load: async () => file(),
});

test('asks for the details of sheet music, filled in from it, then opens it in practice without processing', async () => {
  const { store, path, library } = setUp();
  await act(() => store().process(sheet('ode-to-joy.musicxml', () => odeToJoy())));
  expect(store().problem).toBeUndefined();
  expect(path()).toBe('/details');
  expect(store().naming).toEqual({ fileName: 'ode-to-joy.musicxml', details: { title: 'Ode to Joy' } });
  expect(store().open).toBeUndefined();
  act(() => store().describeSong({ title: 'Ode to Joy', link: 'https://example.org/ode' }));
  expect(store().naming!.details).toEqual({ title: 'Ode to Joy', link: 'https://example.org/ode' });
  await act(async () => store().practise());
  expect(store().naming).toBeUndefined();
  const open = store().open!;
  expect(open.project.link).toBe('https://example.org/ode');
  expect(path()).toBe(`/songs/${open.project.id}/practice`);
  expect(store().job).toBeUndefined();
  expect(open).toMatchObject({ fromSheet: true, project: { title: 'Ode to Joy', fileName: 'ode-to-joy.musicxml' } });
  expect(open.score.notes).toHaveLength(62);
  expect(open.tracks.original).toBeUndefined();
  expect(open.tracks.backing?.left.length).toBeGreaterThan(0);
  expect(decodeSong).not.toHaveBeenCalled();
  expect(library.kept.get(open.project.id)?.sheet?.notes).toHaveLength(62);
});

test('opens sheet music once, however often it is asked to while Practice loads', async () => {
  const { store, library } = setUp();
  await act(() => store().process(sheet('ode-to-joy.musicxml', () => odeToJoy())));
  await act(async () => {
    store().practise();
    store().practise();
  });
  const { id } = store().open!.project;
  await act(async () => store().practise());
  expect(store().open!.project.id).toBe(id);
  expect(library.save).toHaveBeenCalledTimes(1);
});

test('leaves sheet music that is waiting for its details, to add something else', async () => {
  const { store, path } = setUp();
  await act(() => store().process(sheet('ode-to-joy.musicxml', () => odeToJoy())));
  await act(async () => store().leaveNaming());
  expect(path()).toBe('/add');
  expect(store().naming).toBeUndefined();
  expect(store().open).toBeUndefined();
});

test('changes and undoes a song from sheet music like any other', async () => {
  const { store } = setUp();
  await act(() => store().process(sheet('ode-to-joy.musicxml', () => odeToJoy(true))));
  await act(async () => store().practise());
  const first = store().open!.score;
  act(() => store().changeScore(remove(first, first.notes[0]).score));
  expect(store().open).toMatchObject({ changes: 1, canUndo: true });
  expect(store().open!.score.notes).toHaveLength(61);
  act(() => store().undo());
  expect(store().open!.score).toEqual(first);
});

test('says when sheet music has no notes', async () => {
  const empty = musicXml({ parts: [{ name: 'Violin', measures: [note(null, 4)] }] });
  const { store, path } = setUp();
  await act(() => store().process(sheet('empty.musicxml', () => bytes(empty))));
  expect(path()).toBe('/add');
  expect(store().problem).toEqual({ reason: 'no-music', retry: undefined, song: { title: 'empty' } });
});

const pdf = (): Source => ({
  title: 'Ode',
  fileName: 'ode.pdf',
  files: [new File(['%PDF-'], 'ode.pdf')],
  load: async () => new ArrayBuffer(0),
});
const odeXml = () => new TextDecoder().decode(odeToJoy());

test('explains a page that was closed while a score was being made', async () => {
  sessionStorage.setItem('making-a-score', 'yes');
  const { store } = setUp();
  expect(store().problem?.reason).toBe('closed');
  // Reloading now is no longer a surprise.
  expect(sessionStorage).toHaveLength(0);
});

test('notes that a score is being made, until it is done', async () => {
  const { begin, engine, store } = setUp();
  expect(store().problem).toBeUndefined();
  await begin();
  expect(sessionStorage).toHaveLength(1);
  await act(async () => engine.fail(new EngineError('no-melody')));
  expect(sessionStorage).toHaveLength(0);
});

test('reads a PDF on the reading screen, then opens it on review', async () => {
  const { store, path, reading } = setUp();
  await act(async () => void store().process(pdf()));
  expect(path()).toBe('/processing');
  expect(store().job).toMatchObject({ sheet: true, progress: { step: 'readingTools', fraction: 0 } });
  expect(reading.files.map((f) => f.name)).toEqual(['ode.pdf']);
  act(() => reading.update({ step: 'tools', done: 50, total: 100 }));
  expect(store().job!.progress).toEqual({ step: 'readingTools', fraction: 0.5 });
  act(() => reading.update({ step: 'pages', done: 1, total: 2 }));
  expect(store().job!.progress).toEqual({ step: 'pages', fraction: 0.5, pages: 2 });
  expect(store().job!.log.map((l) => l.id)).toEqual(['log.readingTools', 'log.openedSheet']);
  await act(async () => reading.finish({ musicXml: odeXml(), hardToRead: false }));
  expect(store().job).toMatchObject({ ready: true });
  await act(async () => store().practise());
  expect(path()).toMatch(/^\/songs\/.+\/practice$/);
  expect(store().open).toMatchObject({ fromSheet: true, project: { fileName: 'ode.pdf' } });
  expect(store().job).toBeUndefined();
});

test('warns after reading when a page is hard to read, and opens it when asked', async () => {
  const { store, path, reading } = setUp();
  await act(async () => void store().process(pdf()));
  await act(async () => reading.finish({ musicXml: odeXml(), hardToRead: true }));
  expect(path()).toBe('/add');
  expect(store().hardToRead).toBe('ode.pdf');
  expect(store().open).toBeUndefined();
  await act(async () => store().readAnyway());
  expect(path()).toMatch(/^\/songs\/.+\/practice$/);
  expect(store().hardToRead).toBeUndefined();
});

test('says when no music is found in a PDF', async () => {
  const { store, path, reading } = setUp();
  await act(async () => void store().process(pdf()));
  await act(async () => reading.fail(new EngineError('no-music')));
  expect(path()).toBe('/add');
  expect(store().problem).toEqual({
    reason: 'no-music',
    retry: undefined,
    song: { title: 'Ode', step: 'readingTools' },
  });
});

test('stops reading when the reading screen is left', async () => {
  const { store, router, reading } = setUp();
  await act(async () => void store().process(pdf()));
  await act(() => router.navigate('/'));
  expect(reading.signal.aborted).toBe(true);
  expect(store()).toMatchObject({ job: undefined, problem: undefined });
});

test('shows that reading has started before the first page is done', async () => {
  const { store, reading } = setUp();
  await act(async () => void store().process(pdf()));
  act(() => reading.update({ step: 'pages', done: 0, total: 0 }));
  expect(store().job!.progress).toEqual({ step: 'pages', fraction: 0 });
  expect(store().job!.log.map((l) => l.id)).toEqual(['log.readingTools']);
});

test('opens a violin part alone without a backing', async () => {
  const { store, reading } = setUp();
  await act(async () => void store().process(pdf()));
  const violin = new TextDecoder().decode(odeToJoy(true));
  await act(async () => reading.finish({ musicXml: violin, hardToRead: false }));
  await act(async () => store().practise());
  expect(store().open).toMatchObject({ fromSheet: true });
  expect(store().open!.tracks.backing).toBeUndefined();
});

test('forgets a piece that is hard to read when something else is chosen', async () => {
  const { store, reading } = setUp();
  const waitOnIt = async () => {
    await act(async () => void store().process(pdf()));
    await act(async () => reading.finish({ musicXml: odeXml(), hardToRead: true }));
    expect(store().hardToRead).toBe('ode.pdf');
  };
  await waitOnIt();
  await act(() => store().process(sheet('broken.musicxml', () => new ArrayBuffer(3))));
  expect(store().hardToRead).toBeUndefined();
  expect(store().problem).toMatchObject({ reason: 'unreadable' });
  await waitOnIt();
  vi.mocked(openPracticeFile).mockRejectedValueOnce(new EngineError('not-practice'));
  await act(() => store().openFile(new File(['x'], 'a.fortissimo')));
  expect(store().hardToRead).toBeUndefined();
  await waitOnIt();
  await act(() => store().openSong('missing'));
  expect(store().hardToRead).toBeUndefined();
});

test('asks before a piece that is hard to read replaces a song that is not saved', async () => {
  const library = fakeLibrary();
  library.save.mockRejectedValue(new DOMException('', 'QuotaExceededError'));
  vi.mocked(openPracticeFile).mockResolvedValueOnce(sampleProject());
  const { store, reading } = setUp(library);
  await act(() => store().openFile(new File([], 'a.fortissimo')));
  await changeScore(store);
  expect(store().saving).toBe('no-space');
  const before = store().open!.project.id;
  await act(async () => void store().process(pdf()));
  await answer('Leave');
  await act(async () => reading.finish({ musicXml: odeXml(), hardToRead: true }));
  await act(async () => void store().readAnyway());
  await answer('Stay');
  expect(store().open!.project.id).toBe(before);
  expect(store().hardToRead).toBe('ode.pdf');
});

test('remembers the step where the work stopped', async () => {
  const { begin, engine, store } = setUp();
  await begin();
  await act(async () => engine.update({ step: 'notes', fraction: 0.3 }));
  await act(async () => engine.fail(new EngineError('no-melody')));
  expect(store().problem?.song).toEqual({ title: 'Winter Song', step: 'notes' });
});

test('leaves a piece that is hard to read without opening it', async () => {
  const { store, reading } = setUp();
  await act(async () => void store().process(pdf()));
  await act(async () => reading.finish({ musicXml: odeXml(), hardToRead: true }));
  act(() => store().leaveHardToRead());
  expect(store().hardToRead).toBeUndefined();
  expect(store().open).toBeUndefined();
});

test('keeps track of the last copy, and of changes since', async () => {
  const { store } = setUp(fakeLibrary(sampleProject()));
  await act(() => store().openSong('winter'));
  expect(store().open!.project.copy).toBeUndefined();
  await act(async () => store().saveFile());
  expect(store().open!.project.copy).toEqual({ at: expect.any(Number) });
  // Practising doesn't change what is in the file.
  act(() => store().changeSettings({ speed: 0.5 }));
  expect(store().open!.project.copy?.changed).toBeUndefined();
  const { score } = store().open!;
  act(() => store().changeScore(remove(score, score.notes[0]).score));
  expect(store().open!.project.copy?.changed).toBe(true);
  await act(() => store().saveCopy('winter'));
  expect(store().open!.project.copy?.changed).toBeUndefined();
  await act(() => store().editSong('winter', { title: 'Summer Song' }));
  expect(store().open!.project.copy?.changed).toBe(true);
});

test('notes a copy of a song from the list', async () => {
  const library = fakeLibrary(sampleProject({ id: 'a' }));
  const { store } = setUp(library);
  await act(() => store().saveCopy('a'));
  expect(library.copied).toHaveBeenCalledExactlyOnceWith('a');
  await act(() => store().saveCopy('gone'));
  expect(library.copied).toHaveBeenCalledOnce();
});

test('counts a song opened from a file as copied, and remembers "Not now"', async () => {
  vi.mocked(openPracticeFile).mockResolvedValueOnce(sampleProject());
  const { store } = setUp();
  await act(() => store().openFile(new File([], 'a.fortissimo')));
  expect(store().open!.project.copy).toEqual({ at: expect.any(Number) });
  act(() => store().skipCopy());
  expect(store().open!.project.reminded).toBe(true);
});

test('saves a copy before leaving a song that can’t be kept here', async () => {
  const library = fakeLibrary(sampleProject({ id: 'a' }));
  library.save.mockRejectedValue(new DOMException('', 'QuotaExceededError'));
  const { store, begin, path } = setUp(library);
  await act(() => store().openSong('a'));
  await changeScore(store);
  expect(store().saving).toBe('no-space');
  expect(closingWarns()).toBe(true);
  await begin();
  await answer('Save file');
  expect(path()).toBe('/processing');
  expect(store().open!.project.copy).toEqual({ at: expect.any(Number) });
});

test('stays in a song that can’t be kept here when saving its file is given up', async () => {
  vi.stubGlobal('showSaveFilePicker', async () => {
    throw new DOMException('closed', 'AbortError');
  });
  const library = fakeLibrary(sampleProject({ id: 'a' }));
  library.save.mockRejectedValue(new DOMException('', 'QuotaExceededError'));
  const { store, begin, path } = setUp(library);
  await act(() => store().openSong('a'));
  await changeScore(store);
  const before = path();
  await begin();
  await answer('Save file');
  expect(path()).toBe(before);
  expect(store().open!.project.id).toBe('a');
  expect(page.getByRole('button', { name: 'Stay' })).toBeInTheDocument();
});

test('knows that a change made while the file was being saved isn’t in it', async () => {
  const { link } = fakeFile();
  let choose = (_: FileSystemFileHandle) => {};
  vi.stubGlobal(
    'showSaveFilePicker',
    () =>
      new Promise<FileSystemFileHandle>((resolve) => {
        choose = resolve;
      }),
  );
  const { store } = setUp(fakeLibrary(sampleProject()));
  await act(() => store().openSong('winter'));
  let saving = Promise.resolve(false);
  await act(async () => {
    saving = store().saveFile();
  });
  await changeScore(store);
  await act(async () => {
    choose(link);
    await saving;
  });
  expect(store().open!.project.copy).toEqual({ at: expect.any(Number), file: link, changed: true });
});

test('says that a file couldn’t be written only over the song it belongs to', async () => {
  vi.mocked(openPracticeFile).mockResolvedValue(sampleProject());
  const { store } = setUp(fakeLibrary(sampleProject({ id: 'other' })));
  await act(() => store().openFile(new File([], 'a.fortissimo'), fakeFile({ full: true }).link));
  await act(async () => store().saveFile());
  expect(store().fileSaving).toBe('failed');
  await act(() => store().openSong('other'));
  expect(store().fileSaving).toBeUndefined();
});

test('says when a file has been saved, for the status to announce', async () => {
  const { store } = setUp(fakeLibrary(sampleProject()));
  await act(() => store().openSong('winter'));
  expect(store().fileSavedAt).toBeUndefined();
  await act(async () => store().saveFile());
  expect(store().fileSavedAt).toEqual(expect.any(Number));
});

test('has nothing to save for an empty page', async () => {
  const { store } = setUp();
  await act(() => store().startSong());
  await act(async () => store().saveFile());
  expect(download).not.toHaveBeenCalled();
});

test('opens the example of a walkthrough without reading or keeping it, even after a change', async () => {
  vi.stubGlobal('fetch', async () => new Response(readFileSync('src/logic/pieces/music/ode-to-joy.mxl')));
  const library = fakeLibrary();
  const { store, router } = setUp(library);
  await act(() => router.navigate('/songs/example/practice'));
  await act(() => store().openSong('example'));
  expect(store().open!.project).toMatchObject({ id: 'example', title: 'Ode to Joy' });
  expect(store().problem).toBeUndefined();
  await changeScore(store);
  expect(store().open!.changes).toBe(1);
  expect(library.open).not.toHaveBeenCalled();
  expect(library.save).not.toHaveBeenCalled();
  expect(store().saving).toBe('saved');
  vi.unstubAllGlobals();
});

describe('with a server', () => {
  const server = { address: 'https://scores.example.org', key: 'example-key' };
  beforeEach(() => makeScoresOn(server));
  afterEach(() => makeScoresHere());

  test('sends the recording as it was chosen, to the same server until the end', async () => {
    const { store, engine } = setUp();
    const file = new File(['mp3'], 'hunter.mp3');
    expect(await store().speed()).toBe('fast');
    await act(async () => void store().process({ ...source, file }));
    expect(engine.options).toEqual({ allowSlow: undefined, server, file });
    act(() => makeScoresHere());
    expect(store().job?.server).toBe('scores.example.org');
    await act(async () => engine.fail(new EngineError('server-offline')));
    expect(store().problem).toMatchObject({
      reason: 'server-offline',
      retry: { fileName: source.fileName },
      song: { step: 'tools', server: 'scores.example.org' },
    });
    expect(await store().speed()).toBe('slow');
  });

  test('reads a PDF there, and lists what was sent', async () => {
    const { store, reading } = setUp();
    await act(async () => void store().process(pdf()));
    expect(reading.server).toEqual(server);
    act(() => reading.update({ step: 'tools', done: 0.4, total: 1, sending: { done: 1, total: 2 } }));
    expect(store().job!.progress).toMatchObject({ step: 'readingTools', sending: { done: 1, total: 2 } });
    act(() => reading.update({ step: 'pages', done: 1, total: 2 }));
    expect(store().job!.log.map((l) => l.id)).toEqual(['log.sent', 'log.openedSheet']);
    await act(async () => reading.finish({ musicXml: odeXml(), hardToRead: false }));
    expect(store().job).toMatchObject({ ready: true });
  });

  test('opens MusicXML here, as there is nothing to work out', async () => {
    const { store, reading, path } = setUp();
    await act(() => store().process(sheet('ode.musicxml', odeToJoy)));
    expect(path()).toBe('/details');
    expect(reading.files).toBeUndefined();
  });
});
