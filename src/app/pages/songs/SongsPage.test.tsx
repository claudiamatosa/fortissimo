import { screen, within } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { WalkthroughContext } from '@/app/hooks/useWalkthrough';
import type { InstallState } from '@/logic/install/installState';
import { PIECES } from '@/logic/pieces/catalogue';
import { SAMPLES } from '@/logic/pieces/samples';
import { renderInApp } from '@/test/renderInApp';
import { savedSongs } from '@/test/songs';
import { SongsPage } from './SongsPage';

let installState: InstallState = 'unavailable';
vi.mock('@/app/hooks/useInstall', () => ({ useInstall: () => ({ state: installState, install: vi.fn() }) }));

const songs = savedSongs();
const rows = () => screen.queryAllByRole('rowheader').map((heading) => heading.textContent.trim());
beforeEach(() => {
  localStorage.clear();
  installState = 'unavailable';
});

test('lists saved songs, the latest first, with the same ones above as sheets', () => {
  const { store } = renderInApp(<SongsPage />, { songs });
  expect(store.readSongs).toHaveBeenCalledOnce();
  expect(rows()).toEqual(['Ode to Joy', 'Northbound', 'Amazing Grace', 'The Water Is Wide']);
  const recent = within(screen.getByRole('region', { name: 'Recent songs' }));
  expect(recent.getAllByRole('link')).toHaveLength(4);
  expect(recent.getByRole('link', { name: /Amazing Grace finished/ })).toBeInTheDocument();
});

test('finds songs while typing, says how many, and goes back to all', async () => {
  // A week after the test songs were added, the reminder to save copies is a second status.
  localStorage.setItem('copies-not-now', String(Date.now()));
  const { user } = renderInApp(<SongsPage />, { songs });
  await user.keyboard('/');
  expect(screen.getByRole('searchbox', { name: 'Find a song' })).toHaveFocus();
  await user.keyboard('north');
  expect(rows()).toEqual(['Northbound']);
  expect(screen.getByRole('status')).toHaveTextContent('1 of 4 songs');
  await user.keyboard('zzz');
  expect(screen.getByText('No songs match')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Show all songs' }));
  expect(rows()).toHaveLength(4);
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
});

test('filters by where songs came from', async () => {
  const { user } = renderInApp(<SongsPage />, { songs });
  await user.click(screen.getByRole('button', { name: 'Filters' }));
  await user.click(screen.getByRole('checkbox', { name: /Recording/ }));
  expect(rows()).toEqual(['Northbound']);
  expect(screen.getByRole('button', { name: 'Filters, 1' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Clear' }));
  expect(rows()).toHaveLength(4);
});

test('shows each filter beside the search, with a cross that takes it away', async () => {
  const { user } = renderInApp(<SongsPage />, { songs });
  await user.click(screen.getByRole('button', { name: 'Filters' }));
  await user.click(screen.getByRole('checkbox', { name: /Recordings/ }));
  await user.keyboard('{Escape}');
  await user.click(screen.getByRole('button', { name: 'Remove filter: Recordings' }));
  expect(rows()).toHaveLength(4);
  expect(screen.queryByRole('button', { name: /Remove filter/ })).not.toBeInTheDocument();
});

test('sorts by the headings, and turns the order around', async () => {
  const { user } = renderInApp(<SongsPage />, { songs });
  const heading = (name: string) => screen.getByRole('columnheader', { name });
  expect(heading('Last opened')).toHaveAttribute('aria-sort', 'descending');
  await user.click(screen.getByRole('button', { name: 'Song' }));
  expect(rows()[0]).toBe('Amazing Grace');
  expect(heading('Song')).toHaveAttribute('aria-sort', 'ascending');
  expect(heading('Last opened')).not.toHaveAttribute('aria-sort');
  await user.click(screen.getByRole('button', { name: 'Song' }));
  expect(rows()[0]).toBe('The Water Is Wide');
});

test('adds music with the letter A', async () => {
  const { user, path } = renderInApp(<SongsPage />, { songs });
  await user.keyboard('a');
  expect(path()).toBe('/add');
});

test('shows the space that songs take, and switches the shortcuts off', async () => {
  const { user, path } = renderInApp(<SongsPage />, { songs });
  await user.click(screen.getByRole('button', { name: 'Settings' }));
  expect(screen.getByRole('heading', { name: '4 songs use 24 MB' })).toBeInTheDocument();
  await user.click(screen.getByRole('switch', { name: 'Shortcuts with one key' }));
  await user.keyboard('a');
  expect(path()).toBe('/');
  expect(screen.queryByText('add a piece')).not.toBeInTheDocument();
});

test('chooses the colours, or leaves them to the device', async () => {
  const { user } = renderInApp(<SongsPage />, { songs });
  await user.click(screen.getByRole('button', { name: 'Settings' }));
  expect(screen.getByRole('radio', { name: 'Default' })).toBeChecked();
  await user.click(screen.getByRole('radio', { name: 'Dark' }));
  expect(document.documentElement.dataset.theme).toBe('dark');
  await user.click(screen.getByRole('radio', { name: 'Default' }));
  expect(document.documentElement.dataset.theme).toBeUndefined();
});

test('welcomes people who have no songs yet', async () => {
  const { user, store, path } = renderInApp(<SongsPage />, { songs: [] });
  expect(screen.getByRole('heading', { level: 1, name: 'Shall we practise?' })).toBeInTheDocument();
  const file = new File([], 'song.fortissimo');
  await user.upload(screen.getByLabelText('Open saved music'), file);
  expect(store.openFile).toHaveBeenCalledExactlyOnceWith(file, undefined);
  await user.click(screen.getByRole('button', { name: 'Compose a song' }));
  expect(store.startSong).toHaveBeenCalledOnce();
  await user.click(within(screen.getByRole('main')).getByRole('link', { name: 'Add a piece' }));
  expect(path()).toBe('/add');
});

test('does not claim there are none while still looking', () => {
  renderInApp(<SongsPage />);
  expect(screen.queryByText('Shall we practise?')).not.toBeInTheDocument();
});

test('explains when a song from a link is not here, and opens its file instead', async () => {
  const { user, store } = renderInApp(<SongsPage />, { songs, problem: { reason: 'song-not-found' } });
  const notice = screen.getByRole('alert');
  expect(notice).toHaveTextContent('That song isn’t in this app');
  const file = new File([], 'song.fortissimo');
  await user.upload(within(notice).getByLabelText('Open saved music'), file);
  expect(store.openFile).toHaveBeenCalledExactlyOnceWith(file, undefined);
});

test('starts a song with the button or the letter C, where there is room to write', async () => {
  const { user, store, unmount } = renderInApp(<SongsPage />, { songs });
  await user.click(screen.getByRole('button', { name: 'Compose' }));
  await user.keyboard('c');
  expect(store.startSong).toHaveBeenCalledTimes(2);
  unmount();
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  const phone = renderInApp(<SongsPage />, { songs });
  expect(screen.queryByRole('button', { name: 'Compose' })).not.toBeInTheDocument();
  await phone.user.keyboard('c');
  expect(phone.store.startSong).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});

test('shows only the reminder about copies when the suggestion to install is due as well', () => {
  installState = 'prompt';
  renderInApp(<SongsPage />, { songs });
  expect(screen.getByText(/only in this app/)).toBeInTheDocument();
  expect(screen.queryByText('fortissimo works as an app too')).not.toBeInTheDocument();
});

test('suggests installing when there is nothing to remind about', () => {
  installState = 'prompt';
  renderInApp(<SongsPage />, { songs: songs.map((song) => ({ ...song, copy: { at: Date.now() } })) });
  expect(screen.getByText('fortissimo works as an app too')).toBeInTheDocument();
});

const inWalkthrough = (
  <WalkthroughContext value={{ start: () => {}, stop: 'songs' }}>
    <SongsPage />
  </WalkthroughContext>
);
const samples = SAMPLES.flatMap((id) => PIECES.filter((piece) => piece.id === id)).map(({ title }) => title);

test('shows sample songs while the walkthrough is here and there are none', () => {
  const { unmount } = renderInApp(inWalkthrough, { songs: [] });
  expect(rows()).toEqual(samples);
  expect(screen.getByRole('region', { name: 'Recent songs' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Shall we practise?' })).not.toBeInTheDocument();
  unmount();
  renderInApp(<SongsPage />, { songs: [] });
  expect(screen.getByRole('heading', { name: 'Shall we practise?' })).toBeInTheDocument();
});

test('shows only one’s own songs in the walkthrough when there are any', () => {
  renderInApp(inWalkthrough, { songs: songs.slice(1, 2) });
  expect(rows()).toEqual(['Northbound']);
});

test.each([{ songs: [] }, { songs }])('offers to try a piece again when it couldn’t be loaded', async (state) => {
  const { user, store } = renderInApp(<SongsPage />, { ...state, pieceProblem: 'ode-to-joy' });
  const notice = screen.getByRole('alert');
  expect(notice).toHaveTextContent('“Ode to Joy” didn’t load.');
  await user.click(within(notice).getByRole('button', { name: 'Try again' }));
  expect(store.choosePiece).toHaveBeenCalledExactlyOnceWith('ode-to-joy');
});
