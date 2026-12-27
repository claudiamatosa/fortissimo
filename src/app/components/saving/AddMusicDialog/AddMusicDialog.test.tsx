import { screen, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import type { MusicToAdd, ProjectStore } from '@/logic/project/projectStore';
import { renderInApp } from '@/test/renderInApp';
import { AddMusicDialog } from './AddMusicDialog';

const music: MusicToAdd = {
  savedAt: new Date(2026, 11, 14).getTime(),
  pieces: [
    { id: 'green', title: 'Greensleeves', state: 'new' },
    { id: 'ode', title: 'Ode to Joy', state: 'same' },
    { id: 'minuet', title: 'Minuet in G', state: 'differs' },
  ],
};
const show = (onAdd = vi.fn<ProjectStore['addMusic']>(async () => ({ added: 2, failed: false }))) => {
  const onCancel = vi.fn();
  return { onAdd, onCancel, ...renderInApp(<AddMusicDialog music={music} onAdd={onAdd} onCancel={onCancel} />) };
};
const dialog = () => within(screen.getByRole('dialog', { name: 'Add music from this file' }));

test('says what the file holds, and ticks what can be added', () => {
  show();
  expect(
    dialog().getByText(/^This file is from .*14.* and holds 3 pieces\. The ones you tick will be added\.$/),
  ).toBeVisible();
  expect(dialog().getByRole('checkbox', { name: 'All 2 pieces to add' })).toBeChecked();
  expect(dialog().getByRole('checkbox', { name: 'Greensleeves New' })).toBeChecked();
  expect(dialog().getByRole('checkbox', { name: 'Minuet in G Differs from the one here' })).toBeChecked();
  expect(dialog().getByRole('checkbox', { name: 'Ode to Joy Already here, and the same' })).toBeDisabled();
});

test('adds what is ticked, keeping both of a piece that differs unless asked to replace it', async () => {
  const { user, onAdd } = show();
  await user.click(dialog().getByRole('button', { name: 'Add 2 pieces' }));
  expect(onAdd).toHaveBeenLastCalledWith([
    { index: 0, how: 'add' },
    { index: 2, how: 'both' },
  ]);
  await user.click(
    within(dialog().getByRole('group', { name: 'What to do with Minuet in G' })).getByLabelText('Replace mine'),
  );
  await user.click(dialog().getByRole('button', { name: 'Add 2 pieces' }));
  expect(onAdd).toHaveBeenLastCalledWith([
    { index: 0, how: 'add' },
    { index: 2, how: 'replace' },
  ]);
});

test('leaves out a piece that is unticked, with its choice', async () => {
  const { user, onAdd } = show();
  await user.click(dialog().getByRole('checkbox', { name: /Minuet in G/ }));
  expect(dialog().queryByRole('group', { name: 'What to do with Minuet in G' })).toBeNull();
  await user.click(dialog().getByRole('button', { name: 'Add 1 piece' }));
  expect(onAdd).toHaveBeenLastCalledWith([{ index: 0, how: 'add' }]);
  await user.click(dialog().getByRole('checkbox', { name: /Greensleeves/ }));
  expect(dialog().getByRole('button', { name: 'Add music' })).toBeDisabled();
});

test('says when not all of it could be added', async () => {
  const { user } = show(vi.fn<ProjectStore['addMusic']>(async () => ({ added: 1, failed: true })));
  await user.click(dialog().getByRole('button', { name: 'Add 2 pieces' }));
  expect(await dialog().findByRole('alert')).toHaveTextContent('1 piece was added. The rest didn’t go in');
});

test('closes without adding anything', async () => {
  const { user, onAdd, onCancel } = show();
  await user.click(dialog().getByRole('button', { name: 'Cancel' }));
  expect(onCancel).toHaveBeenCalledOnce();
  expect(onAdd).not.toHaveBeenCalled();
});
