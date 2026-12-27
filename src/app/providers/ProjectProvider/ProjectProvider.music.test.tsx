import { act, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import english from '@/i18n/en.json';
import { I18nProvider } from '@/i18n/I18nProvider';
import type { Engine } from '@/logic/engine/types';
import type { Library } from '@/logic/project/library';
import { readMusicFile } from '@/logic/project/musicFile';
import { savePracticeFile } from '@/logic/project/practiceFile';
import { type ProjectStore, useProjectStore } from '@/logic/project/projectStore';
import type { Project } from '@/logic/project/types';
import type { SheetReader } from '@/logic/sheet/types';
import { download } from '@/shared/dom/download';
import { sampleProject } from '@/test/projects';
import { savedSong } from '@/test/songs';
import { ProjectProvider } from './ProjectProvider';

vi.mock('@/shared/dom/download', () => ({ download: vi.fn() }));

/** A library in memory. */
function fakeLibrary(...songs: Project[]) {
  const kept = new Map(songs.map((song) => [song.id, song]));
  return {
    kept,
    list: vi.fn<Library['list']>(async () => [...kept.values()].map(({ id, title }) => savedSong({ id, title }))),
    open: vi.fn<Library['open']>(async (id) => kept.get(id)),
    save: vi.fn<Library['save']>(async (song) => void kept.set(song.id, song)),
    edit: vi.fn<Library['edit']>(async () => {}),
    copied: vi.fn<Library['copied']>(async () => {}),
    remove: vi.fn<Library['remove']>(async () => {}),
    sounds: vi.fn<Library['sounds']>(async () => undefined),
    voices: vi.fn<Library['voices']>(async () => ({})),
    shrink: vi.fn<Library['shrink']>(async () => false),
  };
}

function setUp(library = fakeLibrary(), start = '/') {
  let store!: ProjectStore;
  const Page = () => {
    store = useProjectStore();
    return null;
  };
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: (
          <ProjectProvider engine={{} as Engine} reader={{} as SheetReader} library={library}>
            <Page />
          </ProjectProvider>
        ),
      },
    ],
    { initialEntries: [start] },
  );
  render(
    <I18nProvider locale="en" messages={english}>
      <RouterProvider router={router} />
    </I18nProvider>,
  );
  return { library, store: () => store, path: () => router.state.location.pathname };
}

const winter = () => sampleProject();
const spring = () => sampleProject({ id: 'spring', title: 'Spring Song' });
const never = new AbortController().signal;

/** The file that saving these songs from another browser gives. */
async function fileWith(...songs: Project[]) {
  const { store } = setUp(fakeLibrary(...songs));
  await act(() =>
    store().saveMusic(
      songs.map(({ id }) => id),
      () => {},
      never,
    ),
  );
  const [, blob] = vi.mocked(download).mock.lastCall!;
  vi.mocked(download).mockClear();
  document.body.replaceChildren();
  return new File([blob], 'music.fortissimo');
}

beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}));
afterEach(() => {
  vi.restoreAllMocks();
  vi.mocked(download).mockClear();
});

test('saves several songs as one file, says how far it is, and notes that each has a copy', async () => {
  const library = fakeLibrary(winter(), spring());
  const { store } = setUp(library);
  const onPiece = vi.fn();
  await act(() => store().saveMusic(['winter', 'spring', 'gone'], onPiece, never));
  expect(onPiece.mock.calls).toEqual([
    [0, 'Winter Song'],
    [1, 'Spring Song'],
  ]);
  expect(download).toHaveBeenCalledExactlyOnceWith(
    expect.stringMatching(/^fortissimo-music-\d{4}-\d\d-\d\d\.fortissimo$/),
    expect.any(Blob),
  );
  const music = (await readMusicFile(vi.mocked(download).mock.lastCall![1]))!;
  expect(music.pieces.map(({ id, title }) => [id, title])).toEqual([
    ['winter', 'Winter Song'],
    ['spring', 'Spring Song'],
  ]);
  expect(library.copied.mock.calls).toEqual([['winter'], ['spring']]);
});

test('saves one song as the file it would be alone', async () => {
  const { store } = setUp(fakeLibrary(winter(), spring()));
  await act(() => store().saveMusic(['spring'], () => {}, never));
  expect(download).toHaveBeenCalledExactlyOnceWith('spring-song.fortissimo', expect.any(Blob));
});

test('saves nothing once it is stopped', async () => {
  const library = fakeLibrary(winter(), spring());
  const { store } = setUp(library);
  const stop = new AbortController();
  const saving = store().saveMusic(['winter', 'spring'], () => stop.abort(), stop.signal);
  await expect(act(() => saving)).rejects.toThrow();
  expect(download).not.toHaveBeenCalled();
  expect(library.copied).not.toHaveBeenCalled();
});

test('lists what a file with several pieces holds: new, the same, or one that differs', async () => {
  const file = await fileWith(winter(), spring(), sampleProject({ id: 'summer', title: 'Summer Song' }));
  const { store, path } = setUp(fakeLibrary(winter(), { ...spring(), title: 'Spring, mine' }), '/add');
  await act(() => store().openFile(file));
  expect(store().adding!.pieces).toEqual([
    { id: 'winter', title: 'Winter Song', state: 'same' },
    { id: 'spring', title: 'Spring Song', state: 'differs' },
    { id: 'summer', title: 'Summer Song', state: 'new' },
  ]);
  expect(store().open).toBeUndefined();
  expect(path()).toBe('/add');
  expect(screen.getByRole('dialog', { name: 'Add music from this file' })).toBeVisible();
});

test('adds the chosen pieces: a new one in its place, and one that differs beside the one here or in its place', async () => {
  const file = await fileWith(winter(), spring(), sampleProject({ id: 'summer', title: 'Summer Song' }));
  const library = fakeLibrary({ ...spring(), title: 'Spring, mine' }, { ...winter(), title: 'Winter, mine' });
  const { store, path } = setUp(library, '/add');
  await act(() => store().openFile(file));
  let result: Awaited<ReturnType<ProjectStore['addMusic']>> | undefined;
  await act(async () => {
    result = await store().addMusic([
      { index: 0, how: 'replace' },
      { index: 1, how: 'both' },
      { index: 2, how: 'add' },
    ]);
  });
  expect(result).toEqual({ added: 3, failed: false });
  const titles = [...library.kept.values()].map(({ id, title }) => [
    id === 'winter' || id === 'spring' || id === 'summer' ? id : 'new',
    title,
  ]);
  expect(titles).toEqual([
    ['spring', 'Spring, mine'],
    ['winter', 'Winter Song'],
    ['new', 'Spring Song (2)'],
    ['summer', 'Summer Song'],
  ]);
  expect([...library.kept.values()].every(({ id, copy }) => id === 'spring' || copy)).toBe(true);
  expect(store().adding).toBeUndefined();
  expect(path()).toBe('/');
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('says how many were added when the rest can’t be, and keeps the file open', async () => {
  const file = await fileWith(winter(), spring());
  const library = fakeLibrary();
  library.save
    .mockImplementationOnce(async (song) => void library.kept.set(song.id, song))
    .mockRejectedValue(new Error('Full'));
  const { store } = setUp(library);
  await act(() => store().openFile(file));
  let result: Awaited<ReturnType<ProjectStore['addMusic']>> | undefined;
  await act(async () => {
    result = await store().addMusic([
      { index: 0, how: 'add' },
      { index: 1, how: 'add' },
    ]);
  });
  expect(result).toEqual({ added: 1, failed: true });
  expect(store().adding).toBeDefined();
});

test('closes the file without adding anything', async () => {
  const file = await fileWith(winter(), spring());
  const library = fakeLibrary();
  const { store } = setUp(library);
  await act(() => store().openFile(file));
  await act(async () => screen.getByRole('button', { name: 'Cancel' }).click());
  expect(store().adding).toBeUndefined();
  expect(library.save).not.toHaveBeenCalled();
});

test('explains a file with a list that can’t be read', async () => {
  const { zipSync, strToU8 } = await import('fflate');
  const broken = new File(
    [zipSync({ 'music.json': strToU8('{"version":1}') }) as Uint8Array<ArrayBuffer>],
    'x.fortissimo',
  );
  const { store, path } = setUp();
  await act(() => store().openFile(broken));
  expect(store().problem).toEqual({ reason: 'not-practice' });
  expect(path()).toBe('/add');
});

test('still opens a file with one song as a song', async () => {
  const { store, path } = setUp();
  await act(() => store().openFile(new File([savePracticeFile(winter())], 'winter.fortissimo')));
  expect(store().adding).toBeUndefined();
  expect(store().open!.project.title).toBe('Winter Song');
  expect(path()).toMatch(/^\/songs\/.+\/practice$/);
});
