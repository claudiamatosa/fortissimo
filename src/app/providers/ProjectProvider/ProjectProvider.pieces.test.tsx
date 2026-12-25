import { readFileSync } from 'node:fs';
import { act, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Engine } from '@/core/engine/types';
import type { Library } from '@/core/project/library';
import { type ProjectStore, useProjectStore } from '@/core/project/projectStore';
import type { Project } from '@/core/project/types';
import type { SheetReader } from '@/core/sheet/types';
import english from '@/i18n/en.json';
import { I18nProvider } from '@/i18n/I18nProvider';
import { savedSong } from '@/test/songs';
import { ProjectProvider } from './ProjectProvider';

const music = () => new Response(readFileSync('src/core/pieces/music/ode-to-joy.mxl'));
const fetched = vi.fn<() => Promise<Response>>();

beforeEach(() => {
  fetched.mockReset().mockImplementation(async () => music());
  vi.stubGlobal('fetch', fetched);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function setUp(save?: Library['save']) {
  const kept = new Map<string, Project>();
  const library = {
    list: async () => [...kept.values()].map(({ id, title }) => savedSong({ id, title })),
    open: async (id: string) => kept.get(id),
    save: save ?? (async (song: Project) => void kept.set(song.id, song)),
    edit: async () => {},
    copied: async () => {},
    remove: async (id: string) => void kept.delete(id),
    sounds: async () => undefined,
    voices: async () => ({}),
    shrink: async () => false,
  } satisfies Library;
  const engine: Engine = { speed: async () => 'slow', analyse: () => new Promise(() => {}) };
  const reader: SheetReader = { read: () => new Promise(() => {}) };
  let store!: ProjectStore;
  const Page = () => {
    store = useProjectStore();
    return null;
  };
  const router = createMemoryRouter([
    {
      path: '*',
      element: (
        <ProjectProvider engine={engine} reader={reader} library={library}>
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
  return { kept, router, store: () => store, path: () => router.state.location.pathname };
}

test('opens a piece in Practice, as a song of one’s own', async () => {
  const { kept, store, path } = setUp();
  await act(() => store().choosePiece('ode-to-joy'));
  const [song] = kept.values();
  expect(kept.size).toBe(1);
  expect(song).toMatchObject({ title: 'Ode to Joy', starter: 'ode-to-joy' });
  expect(path()).toBe(`/songs/${song.id}/practice`);
  expect(store().choosing).toBeUndefined();
});

test('makes one song when a piece is pressed twice', async () => {
  const { kept, store } = setUp();
  await act(async () => {
    await Promise.all([store().choosePiece('ode-to-joy'), store().choosePiece('ode-to-joy')]);
  });
  expect(kept.size).toBe(1);
  expect(fetched).toHaveBeenCalledTimes(1);
});

test('makes one song when a piece is pressed again before Practice appears', async () => {
  const { kept, store, path } = setUp();
  await act(async () => {
    // The page is only drawn again after this, so the second press still comes from the first page.
    await store().choosePiece('ode-to-joy');
    await store().choosePiece('ode-to-joy');
  });
  expect(fetched).toHaveBeenCalledTimes(1);
  expect(kept.size).toBe(1);
  expect(path()).toMatch(/practice$/);
  await act(() => store().choosePiece('ode-to-joy'));
  expect(kept.size).toBe(2);
});

test('says which piece is loading', async () => {
  let arrive!: (response: Response) => void;
  fetched.mockReturnValue(new Promise((resolve) => (arrive = resolve)));
  const { store } = setUp();
  let chosen!: Promise<void>;
  await act(async () => {
    chosen = store().choosePiece('ode-to-joy');
  });
  expect(store().choosing).toBe('ode-to-joy');
  await act(async () => {
    arrive(music());
    await chosen;
  });
  expect(store().choosing).toBeUndefined();
});

test('stays on the page when the music can’t be loaded, and works the next time', async () => {
  fetched.mockRejectedValueOnce(new TypeError('Failed to fetch'));
  const { kept, store, path } = setUp();
  await act(() => store().choosePiece('ode-to-joy'));
  expect(store().pieceProblem).toBe('ode-to-joy');
  expect(path()).toBe('/');
  await act(() => store().choosePiece('ode-to-joy'));
  expect(store().pieceProblem).toBeUndefined();
  expect(kept.size).toBe(1);
});

test('closes the notice about a piece', async () => {
  fetched.mockRejectedValueOnce(new TypeError('Failed to fetch'));
  const { store } = setUp();
  await act(() => store().choosePiece('ode-to-joy'));
  act(() => store().dismissPieceProblem());
  expect(store().pieceProblem).toBeUndefined();
});

test('doesn’t open a piece once the person has gone somewhere else', async () => {
  let arrive!: (response: Response) => void;
  fetched.mockReturnValue(new Promise((resolve) => (arrive = resolve)));
  const { kept, router, store, path } = setUp();
  let chosen!: Promise<void>;
  await act(async () => {
    chosen = store().choosePiece('ode-to-joy');
  });
  await act(() => router.navigate('/settings'));
  await act(async () => {
    arrive(music());
    await chosen;
  });
  expect(path()).toBe('/settings');
  expect(kept.size).toBe(0);
});

test('asks before it takes the place of a song that isn’t saved', async () => {
  const full = async () => {
    throw new DOMException('Full', 'QuotaExceededError');
  };
  const { store } = setUp(full);
  await act(() => store().choosePiece('ode-to-joy'));
  const first = store().open!.project.id;
  expect(store().saving).toBe('no-space');
  let chosen!: Promise<void>;
  await act(async () => {
    chosen = store().choosePiece('ode-to-joy');
  });
  expect(store().open!.project.id).toBe(first);
  await act(async () => {
    screen.getByRole('button', { name: 'Leave' }).click();
    await chosen;
  });
  expect(store().open!.project.id).not.toBe(first);
});

test('opens the example of a walkthrough without keeping it', async () => {
  const { store, kept, router } = setUp();
  await act(() => router.navigate('/songs/example/practice'));
  await act(() => store().openSong('example'));
  expect(store().open!.project).toMatchObject({ id: 'example', title: 'Ode to Joy', composer: 'L. van Beethoven' });
  expect(kept.size).toBe(0);
});

test('goes to the songs, with the notice, when the example of a walkthrough can’t be loaded', async () => {
  fetched.mockResolvedValue(new Response(null, { status: 404 }));
  const { store, path, router } = setUp();
  await act(() => router.navigate('/songs/example/practice'));
  await act(() => store().openSong('example'));
  expect(store().pieceProblem).toBe('ode-to-joy');
  expect(store().open).toBeUndefined();
  expect(path()).toBe('/');
});

test.each([
  ['arrives', () => music()],
  ['can’t be loaded', () => new Response(null, { status: 404 })],
])('leaves the person where they are when the example %s after they have left', async (_, response) => {
  let arrive!: (response: Response) => void;
  fetched.mockReturnValue(new Promise((resolve) => (arrive = resolve)));
  const { router, store, path } = setUp();
  await act(() => router.navigate('/songs/example/practice'));
  let example!: Promise<void>;
  await act(async () => {
    example = store().openSong('example');
  });
  await act(() => store().startSong());
  const composing = store().open!.project.id;
  await act(async () => {
    arrive(response());
    await example;
  });
  expect(store().open!.project.id).toBe(composing);
  expect(store().pieceProblem).toBeUndefined();
  expect(path()).toBe(`/songs/${composing}/compose`);
});
