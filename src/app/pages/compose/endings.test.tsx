import { act, fireEvent, render, screen, within } from '@testing-library/react';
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

// Three endings are already too many here, so that reaching the limit takes a few keys.
vi.mock('@/logic/project/limits', () => ({
  MOST_ENDINGS: 2,
  MOST_IDEAS: 200,
  hasRoom: (version?: { endings?: { list: unknown[] } } | null) => (version?.endings?.list.length ?? 0) <= 2,
}));

let audio: ReturnType<typeof fakeAudio>;
beforeEach(() => {
  audio = fakeAudio();
  vi.stubGlobal('scrollTo', () => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** A new song with two measures, of C to F and G to C. */
async function compose() {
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
    for (const key of keys) await act(async () => void fireEvent.keyDown(surface, { key, code: `Digit${key}` }));
  };
  await type('cdefgabc');
  const song = () => save.mock.lastCall![0] as Project;
  const present = () => song().edits!.Beginner!.present!;
  return {
    user,
    type,
    surface,
    present,
    written: () => applyHistory(song().sheet!, song().edits!.Beginner).notes.map((n) => [n.start / 960, n.midi]),
    key: (key: string) => act(async () => void fireEvent.keyDown(surface, { key })),
    press: (name: string | RegExp) => user.click(screen.getByRole('button', { name })),
    panel: () => within(screen.getByRole('complementary', { name: 'Ideas' })),
  };
}
const FIRST = [0, 1, 2, 3];

/** Selects the first note of the second measure, and tries another ending there. */
async function tryThere({ key, user }: Awaited<ReturnType<typeof compose>>) {
  await key('Escape');
  for (let i = 0; i < 3; i++) await key('ArrowLeft');
  await user.keyboard('t');
}

test('tries another ending from the selected bar, types it, and goes back to the first', async () => {
  const song = await compose();
  await tryThere(song);
  expect(song.written().map(([at]) => at)).toEqual(FIRST);
  expect(song.panel().getByText('Endings, from bar 2')).toBeInTheDocument();
  expect(
    screen.getByText('Ending 2 is empty from bar 2, waiting for you to record it or type A to G.'),
  ).toBeInTheDocument();
  expect(song.panel().getByRole('button', { name: 'Try another ending' })).toBeDisabled();

  await song.type('a');
  expect(song.written().at(-1)![0]).toBe(4);
  await song.press(/^Ending 1/);
  expect(song.written()).toHaveLength(8);
  expect(screen.getByText('Ending 1 is in the score.')).toBeInTheDocument();
  await song.press(/^Ending 2/);
  expect(song.written()).toHaveLength(5);
  await song.user.click(screen.getAllByRole('button', { name: 'Undo' })[0]);
  expect(song.written()).toHaveLength(8);
});

test('says how many endings a song can have, and keeps those it has', async () => {
  const song = await compose();
  await tryThere(song);
  await song.type('a');
  await song.user.keyboard('t');
  expect(screen.getByText('A song can have up to 2 endings, so one will have to go first.')).toBeInTheDocument();
  expect(song.present().endings!.list).toHaveLength(2);
});

test('renames, deletes and keeps endings', async () => {
  const song = await compose();
  await tryThere(song);
  await song.press('Rename');
  const name = screen.getByRole('textbox', { name: 'Name of the ending' });
  expect(name).toHaveFocus();
  await song.user.clear(name);
  await song.user.type(name, 'Slow one{Enter}');
  expect(song.present().endings!.list[1].name).toBe('Slow one');
  await song.press('Rename');
  await song.user.keyboard('x{Escape}');
  expect(song.panel().getByText('Slow one')).toBeInTheDocument();

  await song.press('Delete');
  expect(screen.getByText('Slow one is deleted.')).toBeInTheDocument();
  expect(song.written()).toHaveLength(8);
  expect(song.present().endings).toBeUndefined();

  await song.user.click(within(screen.getByRole('status')).getByRole('button', { name: 'Undo' }));
  await song.press('Keep only Slow one');
  expect(song.written()).toHaveLength(4);
  expect(song.present().endings).toBeUndefined();
});

test('says what is needed first', async () => {
  const song = await compose();
  await song.key('Escape');
  await song.key('Escape');
  await song.user.click(screen.getByRole('radio', { name: 'Ideas' }));
  expect(song.panel().getByText(/^Another ending needs some music before it/)).toBeInTheDocument();
  await song.user.keyboard('t');
  expect(song.written()).toHaveLength(8);
});

test('has the keyboard on the music after trying with the button', async () => {
  const song = await compose();
  await song.key('Escape');
  await song.user.click(screen.getByRole('radio', { name: 'Ideas' }));
  await song.press('Try another ending');
  expect(song.surface).toHaveFocus();
  await song.user.keyboard('a');
  expect(song.written()).toHaveLength(5);
});

test('keeps measures as an idea, plays it and puts it into the score', async () => {
  const song = await compose();
  await song.key('Escape');
  await song.user.click(screen.getByRole('radio', { name: 'Ideas' }));
  await song.press('Keep bar 2');
  expect(screen.getByText('Idea 1 is kept. The page is as it was.')).toBeInTheDocument();
  expect(song.written()).toHaveLength(8);
  expect(song.present().ideas).toHaveLength(1);

  await song.press('Play Idea 1');
  await vi.waitFor(() => expect(audio.sounding).toHaveLength(1));
  await song.press('Stop Idea 1');
  expect(audio.sounding).toHaveLength(0);

  await song.press(/^Idea 1/);
  // Nothing is selected, so it goes after the last note.
  await song.press('Put in at bar 3');
  expect(song.written()).toHaveLength(12);
  expect(screen.getByText('Idea 1 is in the score from bar 3.')).toBeInTheDocument();
  await song.press('Rename');
  const name = screen.getByRole('textbox', { name: 'Name of the idea' });
  await song.user.clear(name);
  await song.user.type(name, 'Bridge{Enter}');
  await song.press('Delete');
  expect(song.present().ideas).toEqual([]);
  await song.user.click(within(screen.getByRole('status')).getByRole('button', { name: 'Undo' }));
  expect(song.present().ideas).toMatchObject([{ name: 'Bridge' }]);
});

test('keeps the endings that are not chosen as ideas', async () => {
  const song = await compose();
  await tryThere(song);
  await song.type('a');
  await song.press('Keep only Ending 2');
  expect(song.panel().getByRole('button', { name: /^Ending 1/ })).toBeInTheDocument();
  expect(song.present().ideas).toMatchObject([{ name: 'Ending 1' }]);
});
