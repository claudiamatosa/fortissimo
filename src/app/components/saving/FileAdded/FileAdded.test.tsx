import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { sampleOpen } from '@/test/projects';
import { renderInApp } from '@/test/renderInApp';
import { FileAdded } from './FileAdded';

const open = sampleOpen();
const { id } = open.project;

test('says that the song was added and where changes go, until it is closed', async () => {
  const { user, store } = renderInApp(<FileAdded />, { open, opened: { id, linked: true } });
  const notice = screen.getByRole('status');
  expect(notice).toHaveTextContent('Added to your music');
  expect(notice).toHaveTextContent('“Save file” puts them in the file too.');
  await user.click(screen.getByRole('button', { name: 'Got it' }));
  expect(store.dismissOpened).toHaveBeenCalledOnce();
});

test('says that the file stays as it was where it can’t be written to', () => {
  renderInApp(<FileAdded />, { open, opened: { id, linked: false } });
  expect(screen.getByRole('status')).toHaveTextContent('The file stays as it was until you save a new one.');
});

test.each([
  ['no file was opened', {}],
  ['the file was another song', { opened: { id: 'another', linked: true } }],
])('stays away when %s', (_, store) => {
  renderInApp(<FileAdded />, { open, ...store });
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});
