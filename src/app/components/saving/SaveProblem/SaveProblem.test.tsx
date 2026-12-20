import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { sampleOpen } from '@/test/projects';
import { renderInApp } from '@/test/renderInApp';
import { SaveProblem } from './SaveProblem';

test('stays out of the way while saving works', () => {
  renderInApp(<SaveProblem />, { saving: 'saving' });
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('offers two ways out when the browser is full', async () => {
  const { user, store, path } = renderInApp(<SaveProblem />, { saving: 'no-space' });
  expect(screen.getByRole('alert')).toHaveTextContent('no space left');
  await user.click(screen.getByRole('button', { name: 'Save file' }));
  expect(store.saveFile).toHaveBeenCalledOnce();
  await user.click(screen.getByRole('link', { name: 'Choose songs to delete' }));
  expect(path()).toBe('/');
});

test('does not suggest deleting songs when that would not help', () => {
  renderInApp(<SaveProblem />, { saving: 'blocked' });
  expect(screen.getByRole('alert')).toHaveTextContent('Songs can’t be kept in this browser');
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});

test('goes away once a copy has the latest changes', () => {
  renderInApp(<SaveProblem />, { saving: 'no-space', open: sampleOpen({ copy: { at: 1 } }) });
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('says when a file couldn’t be written, and offers to save again or leave it', async () => {
  const { user, store } = renderInApp(<SaveProblem />, { fileSaving: 'failed' });
  const alert = screen.getByRole('alert');
  expect(alert).toHaveTextContent('I couldn’t save the file');
  expect(alert).toHaveTextContent(
    'Your changes are still safe in this browser. When you save again, you can choose where to put the file',
  );
  await user.click(screen.getByRole('button', { name: 'Save file' }));
  expect(store.saveFile).toHaveBeenCalledOnce();
  await user.click(screen.getByRole('button', { name: 'Not now' }));
  expect(store.dismissFileProblem).toHaveBeenCalledOnce();
});

test('puts the browser first when it can’t keep the song either', () => {
  renderInApp(<SaveProblem />, { saving: 'blocked', fileSaving: 'failed' });
  expect(screen.getByRole('alert')).toHaveTextContent('Songs can’t be kept in this browser');
});
