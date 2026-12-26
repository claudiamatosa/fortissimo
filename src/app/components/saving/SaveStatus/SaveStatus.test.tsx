import { act, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { sampleOpen } from '@/test/projects';
import { renderInApp } from '@/test/renderInApp';
import { SaveStatus } from './SaveStatus';

afterEach(() => void vi.useRealTimers());

const inBrowser = () => screen.getByTestId('save-status');
const inFile = () => screen.getByTestId('file-status');

test.each([
  ['saved', 'Saved in this app'],
  ['saving', 'Saving…'],
  ['no-space', 'Not saved in this app'],
  ['blocked', 'Not saved in this app'],
] as const)('says "%s" in the browser in words, beside the button that saves the file', async (saving, text) => {
  const { user, store } = renderInApp(<SaveStatus />, { open: sampleOpen(), saving });
  expect(inBrowser()).toHaveTextContent(text);
  expect(inFile()).toHaveTextContent('No file yet');
  await user.click(screen.getByRole('button', { name: 'Save file' }));
  expect(store.saveFile).toHaveBeenCalledOnce();
});

test.each([
  [{ at: new Date(2026, 5, 10, 8).getTime() }, 'File saved today'],
  [{ at: new Date(2026, 5, 9, 23).getTime() }, 'File saved yesterday'],
  [{ at: new Date(2026, 5, 1).getTime() }, 'File saved on June 1'],
  [{ at: new Date(2026, 5, 10, 8).getTime(), changed: true }, 'Not in the file yet'],
])('says when the file was saved, or that it is behind, apart from what is in the browser', (copy, text) => {
  vi.useFakeTimers({ now: new Date(2026, 5, 10, 12), toFake: ['Date'] });
  renderInApp(<SaveStatus />, { open: sampleOpen({ copy }) });
  expect(inBrowser()).toHaveTextContent('Saved in this app');
  expect(inFile()).toHaveTextContent(text);
});

test('says that the file is being saved, which can take a while for a long song', () => {
  renderInApp(<SaveStatus />, { open: sampleOpen({ copy: { at: 1, changed: true } }), fileSaving: 'saving' });
  expect(inFile()).toHaveTextContent('Saving the file…');
});

test('shows the save icon before the words of the button, and hides it from screen readers', () => {
  renderInApp(<SaveStatus />, { open: sampleOpen() });
  const button = screen.getByRole('button', { name: 'Save file' });
  expect(button.querySelector('[aria-hidden="true"] svg')).toBeInTheDocument();
});

test('says nothing about the example of a walkthrough, which is kept nowhere', () => {
  renderInApp(<SaveStatus />, { open: sampleOpen({ id: 'example' }) });
  expect(screen.queryByTestId('save-status')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Save file' })).not.toBeInTheDocument();
});

test('has shorter words about the browser for phones, which the styles show in place of the longer ones', () => {
  renderInApp(<SaveStatus />, { open: sampleOpen(), saving: 'blocked' });
  expect(inBrowser().children[0]).toHaveTextContent(/^Not saved in this app$/);
  expect(inBrowser().children[1]).toHaveTextContent(/^Not saved$/);
});

test('announces a file that has just been saved, and nothing else', () => {
  vi.useFakeTimers({ now: 10_000 });
  renderInApp(<SaveStatus />, { open: sampleOpen(), fileSavedAt: 9_000 });
  expect(screen.getByTestId('file-announcement')).toHaveTextContent('File saved');
  // Emptied, so that the next save is announced again.
  act(() => void vi.advanceTimersByTime(5000));
  expect(screen.getByTestId('file-announcement')).toBeEmptyDOMElement();
});

test('doesn’t announce an earlier save again when the page of the song changes', () => {
  vi.useFakeTimers({ now: 100_000 });
  renderInApp(<SaveStatus />, { open: sampleOpen(), fileSavedAt: 9_000 });
  expect(screen.getByTestId('file-announcement')).toBeEmptyDOMElement();
});

test('offers to add a ready-made piece that isn’t kept, in place of the file', async () => {
  const { user, store } = renderInApp(<SaveStatus />, { open: sampleOpen({ unkept: 'declined' }) });
  expect(inBrowser()).toHaveTextContent('Not in your music');
  expect(screen.queryByRole('button', { name: 'Save file' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Add to your music' }));
  expect(store.keepPiece).toHaveBeenCalledOnce();
});
