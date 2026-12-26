import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { sampleOpen } from '@/test/projects';
import { renderInApp } from '@/test/renderInApp';
import { KeepPiece } from './KeepPiece';

const { id } = sampleOpen().project;

test('asks whether to keep a piece, with two answers', async () => {
  const { user, store } = renderInApp(<KeepPiece />, { open: sampleOpen({ unkept: 'asking' }) });
  expect(screen.getByRole('status')).toHaveTextContent('Would you like to keep this piece?');
  await user.click(screen.getByRole('button', { name: 'Add to your music' }));
  expect(store.keepPiece).toHaveBeenCalledOnce();
  await user.click(screen.getByRole('button', { name: 'Not now' }));
  expect(store.skipPiece).toHaveBeenCalledOnce();
});

test('says that a change has added the piece, until it is closed', async () => {
  const { user, store } = renderInApp(<KeepPiece />, { open: sampleOpen(), addedPiece: { id, how: 'changed' } });
  expect(screen.getByRole('status')).toHaveTextContent(/Added to your music.*You made a change/);
  await user.click(screen.getByRole('button', { name: 'Got it' }));
  expect(store.dismissAddedPiece).toHaveBeenCalledOnce();
});

test('only announces a piece that was added by asking, as the notice has done its work', () => {
  renderInApp(<KeepPiece />, { open: sampleOpen(), addedPiece: { id, how: 'asked' } });
  expect(screen.getByRole('status')).toHaveTextContent(/^Added to your music$/);
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

test.each([
  ['the song is in Your music', { open: sampleOpen() }],
  ['it was answered with “Not now”', { open: sampleOpen({ unkept: 'declined' }) }],
  ['another piece was added', { open: sampleOpen(), addedPiece: { id: 'other', how: 'changed' as const } }],
])('stays away when %s', (_, store) => {
  renderInApp(<KeepPiece />, store);
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});
