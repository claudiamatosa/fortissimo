import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { App } from '@/app/App';
import { createRouter } from '@/app/routing/router';
import english from '@/i18n/en.json';
import { I18nProvider } from '@/i18n/I18nProvider';
import type { Engine } from '@/logic/engine/types';
import { applyHistory } from '@/logic/project/history';
import type { Library } from '@/logic/project/library';
import type { Project } from '@/logic/project/types';
import { fakeAudio } from '@/test/fakeAudio';

beforeEach(() => {
  fakeAudio();
  vi.stubGlobal('scrollTo', () => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** A new song with C5 and D5, and an empty second violin. */
async function duet() {
  history.replaceState(null, '', '#/');
  const save = vi.fn<Library['save']>(async () => {});
  const library = { list: async () => [], open: async () => undefined, voices: async () => ({}), save };
  render(
    <I18nProvider locale="en" messages={english}>
      <App router={createRouter({} as Engine, library as unknown as Library, { read: () => new Promise(() => {}) })} />
    </I18nProvider>,
  );
  const user = userEvent.setup();
  await user.click((await screen.findAllByRole('button', { name: 'Compose' }))[0]);
  const surface = await screen.findByRole('application');
  const type = async (keys: string) => {
    for (const key of keys) await act(async () => void fireEvent.keyDown(surface, { key }));
  };
  const song = () => save.mock.lastCall![0] as Project;
  await type('cd');
  await user.click(screen.getByRole('button', { name: 'Add a second violin' }));
  return {
    user,
    surface,
    type,
    song,
    pitches: () => {
      const { notes, other } = applyHistory(song().sheet!, song().edits!.Beginner);
      return [notes, other?.notes].map((line) => line?.map((n) => n.midi));
    },
  };
}

test('adds a violin that is ready to write, and goes between the two', async () => {
  const { surface, type, user, song, pitches } = await duet();
  expect(
    screen.getByText('Violin 2 is ready for you to write. The V key goes between the violins.'),
  ).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Add a second violin' })).toBeNull();
  expect(surface).toHaveFocus();
  await type('ef');
  expect(pitches()).toEqual([
    [72, 74],
    [76, 77],
  ]);
  await user.keyboard('v');
  expect(song().settings.violin).toBe(1);
  await type('g');
  expect(pitches()).toEqual([
    [72, 74, 79],
    [76, 77],
  ]);
});

test('keys for the last note never change the other violin', async () => {
  const { type, user, surface, pitches } = await duet();
  await type('e');
  await user.keyboard('v');
  // The note at the same time in the first violin was not written just now.
  await act(async () => void fireEvent.keyDown(surface, { key: 'ArrowUp' }));
  expect(pitches()).toEqual([[72, 74], [76]]);
});

test('undo opens the violin that it changes, and takes the second one away at last', async () => {
  const { type, user, song, pitches } = await duet();
  await type('e');
  await user.keyboard('v');
  const undo = () => user.click(screen.getAllByRole('button', { name: 'Undo' })[0]);
  await undo();
  expect(song().settings.violin).toBe(2);
  expect(pitches()).toEqual([[72, 74], []]);
  await undo();
  expect(pitches()).toEqual([[72, 74], undefined]);
  expect(screen.getByRole('button', { name: 'Add a second violin' })).toBeInTheDocument();
  await type('b');
  expect(pitches()[0]).toContain(71);
});

test('removes the second violin, and undo brings it back', async () => {
  const { type, user, surface, pitches } = await duet();
  await type('e');
  await user.click(screen.getByRole('button', { name: 'Remove the second violin' }));
  expect(pitches()).toEqual([[72, 74], undefined]);
  expect(screen.getByText('Violin 2 is removed.')).toBeInTheDocument();
  expect(surface).toHaveFocus();
  await user.click(screen.getAllByRole('button', { name: 'Undo' })[0]);
  expect(pitches()).toEqual([[72, 74], [76]]);
});
