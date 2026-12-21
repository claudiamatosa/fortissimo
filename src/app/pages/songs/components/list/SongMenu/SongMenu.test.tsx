import { screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { renderInApp } from '@/test/renderInApp';
import { savedSong } from '@/test/songs';
import { SongMenu } from './SongMenu';

const open = async () => {
  const view = renderInApp(<SongMenu song={savedSong({ changes: 2 })} onEdit={vi.fn()} />);
  const choose = async (name: string) => {
    await view.user.click(screen.getByRole('button', { name: 'More for Ode to Joy' }));
    await view.user.click(screen.getByRole('button', { name }));
  };
  return { ...view, choose };
};

test.each([
  ['Practice', '/songs/ode/practice'],
  ['Arrange', '/songs/ode/edit'],
])('opens the song in %s', async (mode, page) => {
  const { user, path } = await open();
  await user.click(screen.getByRole('button', { name: 'More for Ode to Joy' }));
  await user.click(screen.getByRole('link', { name: mode }));
  expect(path()).toBe(page);
});

test('saves a copy without opening the song', async () => {
  const { store, choose, path } = await open();
  await choose('Save a copy');
  expect(store.saveCopy).toHaveBeenCalledExactlyOnceWith('ode');
  expect(path()).toBe('/');
  expect(screen.queryByRole('group')).not.toBeInTheDocument();
});

test('says how much was changed, and the space it takes', async () => {
  const { user } = await open();
  await user.click(screen.getByRole('button', { name: 'More for Ode to Joy' }));
  expect(screen.getByText(/^2 changes, 4 MB/)).toHaveTextContent('Only in this app');
});

test('asks before deleting', async () => {
  const { user, store, choose } = await open();
  await choose('Delete');
  await user.click(screen.getByRole('button', { name: 'Keep song' }));
  expect(store.deleteSong).not.toHaveBeenCalled();
  await choose('Delete');
  await user.click(screen.getByRole('button', { name: 'Delete song' }));
  expect(store.deleteSong).toHaveBeenCalledExactlyOnceWith('ode');
});

test('opens the original of a song that has a link, in a new tab', async () => {
  const { user } = renderInApp(<SongMenu song={savedSong({ link: 'https://example.org/ode' })} onEdit={vi.fn()} />);
  await user.click(screen.getByRole('button', { name: 'More for Ode to Joy' }));
  const link = screen.getByRole('link', { name: 'View original' });
  expect(link).toHaveAttribute('href', 'https://example.org/ode');
  expect(link).toHaveAttribute('rel', 'noopener noreferrer');
});

test('has no original to open without a link', async () => {
  const { user } = await open();
  await user.click(screen.getByRole('button', { name: 'More for Ode to Joy' }));
  expect(screen.queryByRole('link', { name: 'View original' })).not.toBeInTheDocument();
});
