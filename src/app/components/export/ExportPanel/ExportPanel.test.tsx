import { fireEvent, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { sampleOpen } from '@/test/projects';
import { renderInApp } from '@/test/renderInApp';
import { ExportPanel } from './ExportPanel';

test('opens and closes with Cmd E, and leaves the letter alone', () => {
  renderInApp(<ExportPanel />, { open: sampleOpen() });
  const button = screen.getByRole('button', { name: 'Export' });
  fireEvent.keyDown(document, { key: 'e' });
  expect(button).toHaveAttribute('aria-expanded', 'false');
  fireEvent.keyDown(document, { key: 'e', metaKey: true });
  expect(button).toHaveAttribute('aria-expanded', 'true');
  fireEvent.keyDown(document, { key: 'e', ctrlKey: true });
  expect(button).toHaveAttribute('aria-expanded', 'false');
});

test('asks what to print in place of the sheet, then goes back to the button', async () => {
  const { user } = renderInApp(<ExportPanel />, { open: sampleOpen() });
  const button = screen.getByRole('button', { name: 'Export' });
  await user.click(button);
  await user.click(screen.getByRole('button', { name: 'To print PDF' }));
  expect(screen.getByRole('dialog', { name: 'Print the score' })).toBeInTheDocument();
  expect(button).toHaveAttribute('aria-expanded', 'false');
  await user.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(button).toHaveFocus();
});

test('offers the whole song first', async () => {
  const { user } = renderInApp(<ExportPanel />, { open: sampleOpen() });
  await user.click(screen.getByRole('button', { name: 'Export' }));
  expect(screen.getAllByRole('heading', { level: 2 })[0]).toHaveTextContent('The whole song');
});
