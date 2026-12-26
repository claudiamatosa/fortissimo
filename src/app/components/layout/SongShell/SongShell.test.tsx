import { screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { sampleOpen } from '@/test/projects';
import { renderInApp } from '@/test/renderInApp';
import { SongShell } from './SongShell';

const shell = <SongShell title="Practice Winter Song">The music</SongShell>;

/** As in a window with too little room for the words. */
const withoutRoom = () => {
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(500);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(100);
};
afterEach(() => void vi.restoreAllMocks());

test('names the page after the song and the mode, and the window too', () => {
  renderInApp(shell, { open: sampleOpen() });
  expect(screen.getByRole('heading', { level: 1, name: 'Practice Winter Song' })).toHaveTextContent('Winter Song');
  expect(screen.getByText('Winter Song').closest('[translate]')).toHaveAttribute('translate', 'no');
  expect(document.title).toBe('Practice Winter Song · fortissimo');
  expect(screen.getByRole('main')).toHaveTextContent('The music');
});

test('leads back to the songs', async () => {
  const { user, path } = renderInApp(shell, { open: sampleOpen(), path: '/songs/winter/practice' });
  await user.click(screen.getByRole('link', { name: 'Your music' }));
  expect(path()).toBe('/');
});

test('undoes changes in every mode, or lets the mode do it', async () => {
  const { user, store, unmount } = renderInApp(shell, { open: { ...sampleOpen(), canUndo: true } });
  await user.click(screen.getByRole('button', { name: 'Undo' }));
  expect(store.undo).toHaveBeenCalledOnce();
  expect(screen.getByRole('button', { name: 'Redo' })).toBeDisabled();
  unmount();
  const onUndo = vi.fn();
  const own = renderInApp(
    <SongShell title="Edit" onUndo={onUndo}>
      The music
    </SongShell>,
    { open: { ...sampleOpen(), canUndo: true } },
  );
  await own.user.click(screen.getByRole('button', { name: 'Undo' }));
  expect(onUndo).toHaveBeenCalledOnce();
  expect(own.store.undo).not.toHaveBeenCalled();
});

test('exports the whole song, and says where it is kept', async () => {
  const { user, store } = renderInApp(shell, { open: sampleOpen() });
  expect(screen.getByText('Saved in this app')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Export' }));
  expect(screen.getByRole('region', { name: 'The whole song' })).toBeInTheDocument();
  await user.click(screen.getAllByRole('button', { name: 'Save file' })[0]);
  expect(store.saveFile).toHaveBeenCalledOnce();
});

test('saves the file with Ctrl S, in every mode', async () => {
  const { user, store } = renderInApp(shell, { open: sampleOpen() });
  await user.keyboard('{Control>}s{/Control}');
  expect(store.saveFile).toHaveBeenCalledOnce();
});

test('shows all of a name that is cut short, from the name itself', async () => {
  withoutRoom();
  const { user } = renderInApp(shell, { open: sampleOpen() });
  expect(screen.queryByTestId('whole-text')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Winter Song' }));
  expect(screen.getByTestId('whole-text')).toHaveTextContent('Winter Song');
});
