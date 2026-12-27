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

/** The whole app, as writing depends on what the last key did. Starts a new song. */
async function startSong() {
  history.replaceState(null, '', '#/');
  const save = vi.fn<Library['save']>(async () => {});
  const library = { list: async () => [], open: async () => undefined, save } as unknown as Library;
  render(
    <I18nProvider locale="en" messages={english}>
      <App router={createRouter({} as Engine, library, { read: () => new Promise(() => {}) })} />
    </I18nProvider>,
  );
  const user = userEvent.setup();
  await user.click((await screen.findAllByRole('button', { name: 'Compose' }))[0]);
  const surface = await screen.findByRole('application');
  const song = () => save.mock.lastCall?.[0] as Project | undefined;
  const score = () => applyHistory(song()!.sheet!, song()!.edits!.Beginner);
  return {
    user,
    save,
    score,
    surface,
    key: (key: string, more = {}) => act(async () => void fireEvent.keyDown(surface, { key, ...more })),
    type: async (keys: string) => {
      for (const key of keys) await act(async () => void fireEvent.keyDown(surface, { key, code: `Digit${key}` }));
    },
    press: (name: string) => user.click(screen.getByRole('button', { name })),
    written: () => score().notes.map((n) => [n.start / 960, n.length / 960, n.midi]),
  };
}

test('opens an empty page with the keyboard on it, and keeps nothing until something is written', async () => {
  const { save, surface, type } = await startSong();
  expect(surface).toHaveFocus();
  expect(screen.getByRole('heading', { level: 1, name: 'Compose New song' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Compose' })).toHaveAttribute('aria-current', 'page');
  expect(save).not.toHaveBeenCalled();
  expect(screen.queryByTestId('save-status')).not.toBeInTheDocument();
  await type('c');
  expect(save).toHaveBeenCalled();
});

test('writes letters one after another, near each other, with lengths and rests', async () => {
  const { type, written, score } = await startSong();
  await type('bc4d.e30a');
  expect(written()).toEqual([
    [0, 1, 71],
    [1, 1, 72],
    [2, 0.5, 74],
    [2.5, 0.75, 76],
    [4.25, 1, 81],
  ]);
  expect(score().rests).toEqual([{ start: 3.25 * 960, length: 960 }]);
});

test('changes the note that was just written', async () => {
  const { type, key, written } = await startSong();
  await type('f');
  await key('ArrowUp');
  expect(written()).toEqual([[0, 1, 67]]);
  await key('+', { shiftKey: true });
  await key('ArrowUp', { shiftKey: true });
  expect(written()).toEqual([[0, 1, 80]]);
  await key('-');
  await key('-');
  expect(written()).toEqual([[0, 1, 78]]);
  // After going to another place, the arrows move that.
  await key('ArrowRight');
  await key('ArrowUp');
  expect(written()).toEqual([[0, 1, 78]]);
});

test('uses a chosen sharp for one letter, and for every note that is placed', async () => {
  const { type, key, press, written, surface } = await startSong();
  await press('Sharp');
  act(() => surface.focus());
  await type('ff');
  expect(written().map(([, , midi]) => midi)).toEqual([66, 65]);
  await press('Sharp');
  act(() => surface.focus());
  await key('Enter');
  await key('Enter');
  expect(written().map(([, , midi]) => midi)).toEqual([66, 65, 66, 66]);
});

test('goes back over what was written', async () => {
  const { type, key, written } = await startSong();
  await type('cde');
  await key('Backspace');
  await key('Backspace');
  await type('g');
  expect(written()).toEqual([
    [0, 1, 72],
    [1, 1, 67],
  ]);
});

test('adds measures as they fill up, and undoes the last one with its note', async () => {
  const { type, score, user } = await startSong();
  await type('1cdef');
  expect(score()).toMatchObject({ measures: 5 });
  await type('g');
  expect(score()).toMatchObject({ measures: 6 });
  await user.click(screen.getByRole('button', { name: 'Undo' }));
  expect(score()).toMatchObject({ measures: 5 });
  expect(score().notes).toHaveLength(4);
});

test('changes the key, the time signature and the tempo of the song itself', async () => {
  const { type, score, press, user, surface } = await startSong();
  await type('f');
  await press('Key, C major');
  await user.click(screen.getByRole('radio', { name: /^G major/ }));
  // A new F follows the key, and the first one sounds as it did.
  act(() => surface.focus());
  await type('f');
  expect(score().notes.map((n) => n.midi)).toEqual([65, 66]);
  await press('Time signature, 4/4');
  await user.click(screen.getByRole('radio', { name: '3/4' }));
  await press('Speed, Andante, 84');
  await user.click(screen.getByRole('button', { name: 'Faster' }));
  expect(score()).toMatchObject({ bpm: 85, meters: [{ beats: 3, beatType: 4 }], measures: 6 });
});

test('says on a phone that composing needs more room', async () => {
  const { type } = await startSong();
  await type('c');
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  await userEvent.click(screen.getByRole('link', { name: 'Practice' }));
  await userEvent.click(await screen.findByRole('link', { name: 'Compose' }));
  expect(await screen.findByRole('heading', { name: 'Composing needs a bigger screen' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Export' })).not.toBeInTheDocument();
  expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();
});
