import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { sampleOpen } from '@/test/projects';
import { renderInApp } from '@/test/renderInApp';
import { CopyReminder } from './CopyReminder';

const changed = (project = {}) => ({ open: { ...sampleOpen(project), changes: 1 } });

test('reminds once there is a change to lose, with two answers', async () => {
  const { user, store } = renderInApp(<CopyReminder />, changed());
  expect(screen.getByRole('status')).toHaveTextContent('This song is only in this app');
  await user.click(screen.getByRole('button', { name: 'Save file' }));
  expect(store.saveFile).toHaveBeenCalledOnce();
  await user.click(screen.getByRole('button', { name: 'Not now' }));
  expect(store.skipCopy).toHaveBeenCalledOnce();
});

test.each([
  ['nothing has changed', { open: sampleOpen() }],
  ['there is a copy', changed({ copy: { at: 1, changed: true } })],
  ['it is a piece that isn’t kept yet', changed({ unkept: 'declined' })],
  [
    'the notice about a piece that was just added is open',
    { ...changed(), addedPiece: { id: sampleOpen().project.id, how: 'changed' as const } },
  ],
  ['it was answered before', changed({ reminded: true })],
  ['the song can’t be kept here at all', { ...changed(), saving: 'blocked' as const }],
])('stays away when %s', (_, store) => {
  renderInApp(<CopyReminder />, store);
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});
