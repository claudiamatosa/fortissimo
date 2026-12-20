import { screen, within } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import type { InstallState } from '@/core/install/installState';
import { renderInApp } from '@/test/renderInApp';
import { savedSongs } from '@/test/songs';
import { InstallSuggestion } from './InstallSuggestion';
import styles from './InstallSuggestion.module.css';

let state: InstallState = 'prompt';
const install = vi.fn<() => Promise<boolean>>();
vi.mock('@/app/hooks/useInstall', () => ({ useInstall: () => ({ state, install }) }));

const songs = savedSongs().map((song) => ({ ...song, copy: { at: Date.now() } }));
beforeEach(() => {
  localStorage.clear();
  state = 'prompt';
  install.mockReset();
});

test('offers the install sheet, and goes once it is accepted', async () => {
  install.mockResolvedValue(true);
  const { user } = renderInApp(<InstallSuggestion songs={songs} />);
  expect(screen.getByRole('status')).toHaveTextContent('fortissimo works as an app too');
  await user.click(screen.getByRole('button', { name: 'Install fortissimo' }));
  expect(install).toHaveBeenCalledOnce();
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});

test('stays where the install sheet is turned down', async () => {
  install.mockResolvedValue(false);
  const { user } = renderInApp(<InstallSuggestion songs={songs} />);
  await user.click(screen.getByRole('button', { name: 'Install fortissimo' }));
  expect(screen.getByRole('status')).toBeInTheDocument();
});

test.each([
  ['ios', 'Adding fortissimo to your Home Screen'],
  ['mac', 'Adding fortissimo to your Dock'],
] as const)('opens the steps in a dialog for %s, and leaves the notice when it closes', async (next, title) => {
  state = next;
  const { user } = renderInApp(<InstallSuggestion songs={songs} />);
  await user.click(screen.getByRole('button', { name: 'Install fortissimo' }));
  expect(install).not.toHaveBeenCalled();
  const dialog = within(screen.getByRole('dialog', { name: title }));
  expect(dialog.getAllByRole('listitem')).toHaveLength(3);
  await user.click(dialog.getByRole('button', { name: 'Done' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('status')).toBeInTheDocument();
});

test('goes with "Not now", and does not come back', async () => {
  const { user, unmount } = renderInApp(<InstallSuggestion songs={songs} />);
  await user.click(screen.getByRole('button', { name: 'Not now' }));
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  unmount();
  renderInApp(<InstallSuggestion songs={songs} />);
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});

test('shows nothing where installing is not possible, or there are no songs', () => {
  state = 'unavailable';
  const { unmount } = renderInApp(<InstallSuggestion songs={songs} />);
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  unmount();
  state = 'prompt';
  renderInApp(<InstallSuggestion songs={[]} />);
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});

test('wiggles once as it appears', () => {
  renderInApp(<InstallSuggestion songs={songs} />);
  expect(screen.getByRole('status').parentElement).toHaveClass(styles.suggestion);
});

test('waits where the reminder about copies is due', () => {
  renderInApp(<InstallSuggestion songs={savedSongs()} />);
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});
