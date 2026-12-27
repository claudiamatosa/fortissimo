import { fireEvent, screen, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { PIECES } from '@/logic/pieces/catalogue';
import { fromFile } from '@/logic/project/sources';
import { makeScoresHere, makeScoresOn } from '@/logic/server/setting';
import { renderInApp } from '@/test/renderInApp';
import { savedSong } from '@/test/songs';
import { ImportPage } from './ImportPage';

const file = new File(['x'], 'song.mp3');

test('starts with an audio file or a saved file', async () => {
  const { user, store } = renderInApp(<ImportPage />);
  await user.upload(screen.getByLabelText('Choose a file'), file);
  expect(store.process).toHaveBeenLastCalledWith(expect.objectContaining({ fileName: 'song.mp3' }));
  const practice = new File(['x'], 'song.fortissimo');
  await user.upload(screen.getByLabelText('Open saved music'), practice);
  expect(store.openFile).toHaveBeenCalledExactlyOnceWith(practice, undefined);
});

test('leaves a missing song to the songs page', () => {
  renderInApp(<ImportPage />, { problem: { reason: 'song-not-found' } });
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('offers the same song again when that could work', async () => {
  const retry = fromFile(file);
  const { user, store } = renderInApp(<ImportPage />, { problem: { reason: 'download', retry } });
  expect(screen.getByRole('alert')).toHaveTextContent('The audio tools didn’t download');
  await user.click(screen.getByRole('button', { name: 'Try again' }));
  expect(store.process).toHaveBeenCalledExactlyOnceWith(retry);
});

test('asks for another song when the same one would fail again', async () => {
  const { user, store } = renderInApp(<ImportPage />, { problem: { reason: 'no-melody' } });
  expect(screen.getByRole('alert')).toHaveTextContent('I couldn’t find a clear melody');
  expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
  await user.upload(screen.getByLabelText('Choose another file'), file);
  expect(store.process).toHaveBeenCalledOnce();
});

const slowly = { speed: vi.fn(async () => 'slow' as const) };
const SLOW_TEXT =
  'Turning on WebGPU in the settings of your browser will make the creation of the score faster. If not, you can still proceed, but it will be considerably slower.';

test('warns before making a score slowly', async () => {
  const { user, store } = renderInApp(<ImportPage />, slowly);
  await user.upload(screen.getByLabelText('Choose a file'), file);
  const notice = await screen.findByRole('dialog', { name: 'Making the score here will be slow' });
  expect(notice).toHaveTextContent(SLOW_TEXT);
  expect(store.process).not.toHaveBeenCalled();
});

test('makes it anyway when asked', async () => {
  const { user, store } = renderInApp(<ImportPage />, slowly);
  await user.upload(screen.getByLabelText('Choose a file'), file);
  await user.click(await screen.findByRole('button', { name: 'Make it anyway' }));
  expect(store.process).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ fileName: 'song.mp3', allowSlow: true }),
  );
});

test('asks again for another recording', async () => {
  const { user, store } = renderInApp(<ImportPage />, slowly);
  await user.upload(screen.getByLabelText('Choose a file'), file);
  await screen.findByRole('dialog');
  await user.upload(screen.getByLabelText('Choose another file'), new File(['y'], 'other.wav'));
  expect(await screen.findByText('other.wav')).toBeInTheDocument();
  expect(screen.getByRole('dialog', { name: 'Making the score here will be slow' })).toBeInTheDocument();
  expect(store.process).not.toHaveBeenCalled();
});

test('opens sheet music without asking', async () => {
  const { user, store } = renderInApp(<ImportPage />, slowly);
  await user.upload(screen.getByLabelText('Choose a file'), new File(['<score-partwise/>'], 'tune.musicxml'));
  expect(store.process).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ fileName: 'tune.musicxml' }));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('starts at once with WebGPU', async () => {
  const { user, store } = renderInApp(<ImportPage />);
  await user.upload(screen.getByLabelText('Choose a file'), file);
  expect(store.process).toHaveBeenCalledExactlyOnceWith(expect.not.objectContaining({ allowSlow: true }));
});

test('says when scores can’t be made in this browser at all', async () => {
  const { user, store } = renderInApp(<ImportPage />, { speed: vi.fn(async () => 'none' as const) });
  await user.upload(screen.getByLabelText('Choose a file'), file);
  expect(await screen.findByRole('alert')).toHaveTextContent('Scores can’t be made in this browser');
  expect(screen.queryByRole('button', { name: 'Make it anyway' })).not.toBeInTheDocument();
  expect(store.process).not.toHaveBeenCalled();
  await user.upload(screen.getByLabelText('Choose another file'), new File(['<score-partwise/>'], 'tune.musicxml'));
  expect(store.process).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ fileName: 'tune.musicxml' }));
});

test('warns that a page may be hard to read, and reads it anyway when asked', async () => {
  const readAnyway = vi.fn();
  const { user } = renderInApp(<ImportPage />, { hardToRead: 'scan.pdf', readAnyway });
  expect(screen.getByRole('heading', { name: 'This page may be hard to read' })).toBeInTheDocument();
  expect(screen.getByText(/^scan\.pdf is small or blurry/)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Read it anyway' }));
  expect(readAnyway).toHaveBeenCalledOnce();
});

test('reads a PDF, and several pictures as one piece in name order', async () => {
  const { user, store } = renderInApp(<ImportPage />);
  await user.upload(screen.getByLabelText('Choose a file'), new File(['%PDF-'], 'tune.pdf'));
  expect(store.process).toHaveBeenLastCalledWith(expect.objectContaining({ fileName: 'tune.pdf' }));
  const pages = ['page-10.png', 'page-2.png', 'page-1.png'].map((name) => new File(['x'], name));
  await user.upload(screen.getByLabelText('Choose a file'), pages);
  const last = vi.mocked(store.process).mock.lastCall![0];
  expect(last.files!.map((f: File) => f.name)).toEqual(['page-1.png', 'page-2.png', 'page-10.png']);
  expect(last.title).toBe('page-1');
});

test('says scores can’t be made here even after a page that is hard to read', async () => {
  const { user } = renderInApp(<ImportPage />, { hardToRead: 'scan.pdf', speed: vi.fn(async () => 'none' as const) });
  await user.upload(screen.getByLabelText('Choose another file'), file);
  expect(await screen.findByRole('alert')).toHaveTextContent('Scores can’t be made in this browser');
});

test('takes several pictures again after a failure', async () => {
  const { user, store } = renderInApp(<ImportPage />, {
    problem: { reason: 'no-music', song: { title: 'page-1', step: 'reading' } },
  });
  const pages = [new File(['x'], 'page-1.png'), new File(['x'], 'page-2.png')];
  await user.upload(screen.getByLabelText('Choose another file'), pages);
  expect(vi.mocked(store.process).mock.lastCall![0].files).toHaveLength(2);
});

test('leaves a page that is hard to read, or a slow score, to add something else', async () => {
  const leaveHardToRead = vi.fn();
  const { user, unmount } = renderInApp(<ImportPage />, { hardToRead: 'scan.pdf', leaveHardToRead });
  expect(screen.getByRole('complementary', { name: 'Your music' })).toHaveTextContent('scan.pdf');
  fireEvent(screen.getByRole('dialog'), new Event('cancel'));
  expect(leaveHardToRead).toHaveBeenCalledOnce();
  unmount();
  const slow = renderInApp(<ImportPage />, slowly);
  await user.upload(screen.getByLabelText('Choose a file'), file);
  fireEvent(await screen.findByRole('dialog'), new Event('cancel'));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(slow.store.process).not.toHaveBeenCalled();
});

test('names the song that was not made, and shows where the work stopped', () => {
  renderInApp(<ImportPage />, { problem: { reason: 'no-melody', song: { title: 'Hunter', step: 'notes' } } });
  expect(screen.getByRole('heading', { level: 1, name: 'Hunter' })).toHaveAttribute('translate', 'no');
  expect(screen.getByText('Hunter wasn’t made into a score')).toBeInTheDocument();
  const panel = screen.getByRole('complementary', { name: 'Making your violin score' });
  expect(panel).toHaveTextContent('Find the notes in the melody Stopped here');
});

test('opens a saved song from the same button, or where nothing else can be done', async () => {
  const saved = new File(['x'], 'song.fortissimo');
  const { user, store } = renderInApp(<ImportPage />, { problem: { reason: 'unsupported' } });
  await user.upload(screen.getByLabelText('Choose another file'), saved);
  await user.upload(screen.getByLabelText('Open saved music'), saved);
  expect(store.openFile).toHaveBeenCalledTimes(2);
  expect(store.process).not.toHaveBeenCalled();
});

test('tells phones about the download, as there is no room for what a song gives', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  renderInApp(<ImportPage />);
  expect(screen.getByText(/first song will download about 260 MB/)).toBeInTheDocument();
  vi.unstubAllGlobals();
});

test('tells phones that music is uploaded when a server makes the scores', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  makeScoresOn({ address: 'https://scores.example.org' });
  renderInApp(<ImportPage />);
  expect(screen.getByText(/Your music will be uploaded to scores\.example\.org/)).toBeInTheDocument();
  expect(screen.queryByText(/never uploaded/)).not.toBeInTheDocument();
  makeScoresHere();
  vi.unstubAllGlobals();
});

test('shows that the music didn’t get to the server', () => {
  renderInApp(<ImportPage />, {
    problem: { reason: 'server-offline', song: { title: 'Hunter', step: 'tools', server: 'scores.example.org' } },
  });
  expect(screen.getByRole('alert')).toHaveTextContent('I couldn’t reach your server');
  expect(screen.getByRole('complementary', { name: 'Making your violin score' })).toHaveTextContent(
    'Send the recording to your server Stopped here',
  );
});

const READY = 'Or start with a piece that’s ready to play';
const ready = () => screen.queryByRole('region', { name: READY });

test('offers only the pieces that aren’t among the songs', async () => {
  const [here, ...others] = PIECES;
  const { user, store } = renderInApp(<ImportPage />, { songs: [savedSong({ starter: here.id })] });
  const buttons = within(ready()!).getAllByRole('button');
  expect(buttons).toHaveLength(others.length);
  expect(within(ready()!).queryByText(here.title)).not.toBeInTheDocument();
  await user.click(within(ready()!).getByRole('button', { name: new RegExp(others[0].title) }));
  expect(store.choosePiece).toHaveBeenCalledExactlyOnceWith(others[0].id);
});

test('gives the whole sheet to files when no piece is left, or before the songs have been read', () => {
  const { unmount } = renderInApp(<ImportPage />, {
    songs: PIECES.map(({ id }) => savedSong({ id, starter: id })),
  });
  const zone = () => screen.getByRole('group', { name: 'Add a recording or sheet music' });
  expect(ready()).not.toBeInTheDocument();
  expect(zone()).not.toHaveAttribute('data-compact');
  unmount();
  const reading = renderInApp(<ImportPage />, { songs: undefined });
  expect(ready()).not.toBeInTheDocument();
  reading.unmount();
  renderInApp(<ImportPage />, { songs: [] });
  expect(ready()).toBeInTheDocument();
  expect(zone()).toHaveAttribute('data-compact');
});

test('leaves the pieces out while a file has a problem or waits for an answer', async () => {
  const failed = renderInApp(<ImportPage />, { songs: [], problem: { reason: 'no-melody' } });
  expect(ready()).not.toBeInTheDocument();
  failed.unmount();
  const { user } = renderInApp(<ImportPage />, { songs: [], ...slowly });
  await user.upload(screen.getByLabelText('Choose a file'), file);
  await screen.findByRole('dialog');
  expect(screen.queryByRole('region', { name: READY, hidden: true })).not.toBeInTheDocument();
});

test('offers to try a piece again when it couldn’t be loaded', async () => {
  const { user, store } = renderInApp(<ImportPage />, { songs: [], pieceProblem: 'frere-jacques' });
  expect(screen.getByRole('alert')).toHaveTextContent('“Frère Jacques” didn’t load.');
  await user.click(screen.getByRole('button', { name: 'Try again' }));
  expect(store.choosePiece).toHaveBeenCalledExactlyOnceWith('frere-jacques');
});
