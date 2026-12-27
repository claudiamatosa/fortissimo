import { act, screen, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import type { ProjectStore } from '@/logic/project/projectStore';
import { renderInApp } from '@/test/renderInApp';
import { savedSong } from '@/test/songs';
import { CopiesDialog } from './CopiesDialog';

const now = Date.now();
const songs = [
  savedSong({ id: 'ode', title: 'Ode to Joy', copy: { at: now } }),
  savedSong({ id: 'north', title: 'Northbound', bytes: 14_000_000 }),
  savedSong({ id: 'minuet', title: 'Minuet in G', bytes: 3_000_000, copy: { at: now, changed: true } }),
];
const show = (state: Partial<ProjectStore> = {}, ticked = ['north', 'minuet']) => {
  const onClose = vi.fn();
  return { onClose, ...renderInApp(<CopiesDialog songs={songs} ticked={ticked} onClose={onClose} />, state) };
};
const dialog = () => within(screen.getByRole('dialog'));

test('lists every song with its size or its copy, and ticks the ones it was given', () => {
  show();
  expect(screen.getByRole('dialog', { name: 'Save music to your computer' })).toBeVisible();
  expect(dialog().getByRole('checkbox', { name: 'All 3 pieces' })).not.toBeChecked();
  expect(dialog().getByRole('checkbox', { name: 'Ode to Joy File saved today' })).not.toBeChecked();
  expect(dialog().getByRole('checkbox', { name: 'Northbound 14 MB · No copy yet' })).toBeChecked();
  expect(dialog().getByRole('checkbox', { name: 'Minuet in G 3 MB · Changed since the file was saved' })).toBeChecked();
});

test('saves what is ticked, in the order of the list, then closes', async () => {
  const { user, store, onClose } = show({}, ['minuet']);
  await user.click(dialog().getByRole('checkbox', { name: /Ode to Joy/ }));
  await user.click(dialog().getByRole('button', { name: 'Save 2 pieces' }));
  expect(store.saveMusic).toHaveBeenCalledExactlyOnceWith(
    ['ode', 'minuet'],
    expect.any(Function),
    expect.any(AbortSignal),
  );
  expect(onClose).toHaveBeenCalledOnce();
});

test('ticks all of it at once, and saves nothing while nothing is ticked', async () => {
  const { user } = show({}, []);
  expect(dialog().getByRole('button', { name: 'Save music' })).toBeDisabled();
  await user.click(dialog().getByRole('checkbox', { name: 'All 3 pieces' }));
  expect(dialog().getByRole('button', { name: 'Save 3 pieces' })).toBeEnabled();
});

test('shows how far it is while the file is made, and stops when asked', async () => {
  let stopped: AbortSignal | undefined;
  let report: ((index: number, title: string) => void) | undefined;
  const saveMusic = vi.fn<ProjectStore['saveMusic']>(
    (_ids, onPiece, signal) =>
      new Promise((_done, fail) => {
        report = onPiece;
        stopped = signal;
        signal.addEventListener('abort', () => fail(signal.reason));
      }),
  );
  const { user, onClose } = show({ saveMusic });
  await user.click(dialog().getByRole('button', { name: 'Save 2 pieces' }));
  act(() => report!(1, 'Minuet in G'));
  expect(screen.getByRole('dialog', { name: 'Saving 2 pieces' })).toBeVisible();
  expect(dialog().getByText('2 of 2 pieces')).toBeVisible();
  expect(dialog().getByText('Minuet in G')).toBeVisible();
  expect(dialog().getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
  await user.click(dialog().getByRole('button', { name: 'Stop' }));
  expect(stopped!.aborted).toBe(true);
  expect(await screen.findByRole('dialog', { name: 'Save music to your computer' })).toBeVisible();
  expect(onClose).not.toHaveBeenCalled();
});
