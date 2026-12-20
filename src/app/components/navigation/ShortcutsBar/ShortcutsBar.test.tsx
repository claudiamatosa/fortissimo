import { screen } from '@testing-library/react';
import { beforeEach, expect, test } from 'vitest';
import { renderInApp } from '@/test/renderInApp';
import { ShortcutsBar } from './ShortcutsBar';

beforeEach(() => localStorage.clear());
const bar = <ShortcutsBar shortcuts={[{ keys: 'A', does: 'add a piece' }]}>9 songs</ShortcutsBar>;

test('shows what each key does', () => {
  renderInApp(bar);
  expect(screen.getByText('A')).toBeInTheDocument();
  expect(screen.getByText('add a piece')).toBeInTheDocument();
  expect(screen.getByText('9 songs')).toBeInTheDocument();
});

test('shows no keys once they are switched off', () => {
  localStorage.setItem('shortcuts', 'off');
  renderInApp(bar);
  expect(screen.queryByText('add a piece')).not.toBeInTheDocument();
  expect(screen.getByText('9 songs')).toBeInTheDocument();
});

test('opens the list of all shortcuts, even when they are switched off', async () => {
  localStorage.setItem('shortcuts', 'off');
  const { user } = renderInApp(bar);
  await user.click(screen.getByRole('button', { name: 'All shortcuts' }));
  expect(screen.getByRole('dialog', { name: 'All shortcuts' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('opens Settings from the gear after All shortcuts', async () => {
  const { user } = renderInApp(bar);
  const gear = screen.getByRole('button', { name: 'Settings' });
  expect(screen.getByRole('button', { name: 'All shortcuts' }).compareDocumentPosition(gear)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  );
  await user.click(gear);
  expect(screen.getByRole('group', { name: 'Settings' })).toBeInTheDocument();
});

test('links to the code on GitHub after the gear', () => {
  renderInApp(bar);
  const gear = screen.getByRole('button', { name: 'Settings' });
  const code = screen.getByRole('link', { name: 'Code on GitHub (opens in a new tab)' });
  expect(gear.compareDocumentPosition(code)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
});
