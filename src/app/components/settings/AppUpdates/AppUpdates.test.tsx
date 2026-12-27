import { act, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { lookForUpdate, openUpdate } from '@/logic/offline/updates';
import { renderInApp } from '@/test/renderInApp';
import { AppUpdates } from './AppUpdates';

vi.mock('@/logic/offline/updates', () => ({ lookForUpdate: vi.fn(), openUpdate: vi.fn() }));
beforeEach(() => void vi.mocked(lookForUpdate).mockReset());
afterEach(() => void vi.mocked(openUpdate).mockReset());

test.each([
  ['latest', 'This is the latest version.'],
  ['offline', 'I can check once you’re online.'],
  ['failed', 'I couldn’t check this time.'],
] as const)('looks for an update right away, and has no button without one: %s', async (found, words) => {
  vi.mocked(lookForUpdate).mockResolvedValue(found);
  renderInApp(<AppUpdates />);
  expect(screen.getByRole('status')).toHaveTextContent('Checking…');
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(words));
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

test('has a button that opens the update when there is one', async () => {
  vi.mocked(lookForUpdate).mockResolvedValue('ready');
  const { user } = renderInApp(<AppUpdates />);
  const button = await screen.findByRole('button', { name: 'Update' });
  expect(screen.getByRole('status')).toHaveTextContent('A new version is ready.');
  expect(openUpdate).not.toHaveBeenCalled();
  await user.click(button);
  expect(openUpdate).toHaveBeenCalledOnce();
});

test('looks again when the connection comes back', async () => {
  vi.mocked(lookForUpdate).mockResolvedValueOnce('offline').mockResolvedValueOnce('ready');
  renderInApp(<AppUpdates />);
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('I can check once you’re online.'));
  act(() => void window.dispatchEvent(new Event('online')));
  expect(await screen.findByRole('button', { name: 'Update' })).toBeInTheDocument();
});
