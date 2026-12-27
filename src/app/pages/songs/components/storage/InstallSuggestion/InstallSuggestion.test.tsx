import { act, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import type { SavedSong } from '@/logic/project/library';
import { renderInApp } from '@/test/renderInApp';
import { savedSongs } from '@/test/songs';
import { InstallSuggestion } from './InstallSuggestion';
import styles from './InstallSuggestion.module.css';

const songs = savedSongs().map((song) => ({ ...song, copy: { at: Date.now() } }));
beforeEach(() => localStorage.clear());

/** What Chrome sends when the app can be installed, to the installer the app really uses. */
function offerInstall(outcome: 'accepted' | 'dismissed') {
  const prompt = vi.fn(async () => {});
  act(() => {
    window.dispatchEvent(
      Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
        prompt,
        userChoice: Promise.resolve({ outcome }),
      }),
    );
  });
  return prompt;
}

test.each(['accepted', 'dismissed'] as const)(
  'offers the install sheet, and goes once it is %s, as the browser offers it only once',
  async (outcome) => {
    const { user } = renderInApp(<InstallSuggestion songs={songs} />);
    const prompt = offerInstall(outcome);
    expect(screen.getByRole('status')).toHaveTextContent('fortissimo works as an app too');
    await user.click(screen.getByRole('button', { name: 'Install fortissimo' }));
    expect(prompt).toHaveBeenCalledOnce();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  },
);

test.each([
  ['ios', 'Adding fortissimo to your Home Screen'],
  ['mac', 'Adding fortissimo to your Dock'],
] as const)('opens the steps in a dialog for %s, and leaves the notice when it closes', async (state, title) => {
  const { user } = renderInApp(<InstallSuggestion songs={songs} state={state} />);
  await user.click(screen.getByRole('button', { name: 'Install fortissimo' }));
  const dialog = within(screen.getByRole('dialog', { name: title }));
  expect(dialog.getAllByRole('listitem')).toHaveLength(3);
  await user.click(dialog.getByRole('button', { name: 'Done' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('status')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Install fortissimo' })).toHaveFocus();
});

test('goes with "Not now", and does not come back', async () => {
  const { user, unmount } = renderInApp(<InstallSuggestion songs={songs} state="ios" />);
  await user.click(screen.getByRole('button', { name: 'Not now' }));
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  unmount();
  renderInApp(<InstallSuggestion songs={songs} state="ios" />);
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});

test('shows nothing where installing is not possible, or there are no songs', () => {
  const { unmount } = renderInApp(<InstallSuggestion songs={songs} />);
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  unmount();
  renderInApp(<InstallSuggestion songs={[]} state="ios" />);
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});

/** The suggestion as it is just after the page loads, before it has wiggled. */
async function afterLoading() {
  vi.resetModules();
  // One after the other, so that both use the same copy of every module they share.
  const { renderInApp: render } = await import('@/test/renderInApp');
  const { InstallSuggestion: Fresh } = await import('./InstallSuggestion');
  return { render, Fresh };
}

test('wiggles the first time it appears after the page loads, and not on the next visit to the list', async () => {
  const { render, Fresh } = await afterLoading();
  const { unmount } = render(<Fresh songs={songs} state="ios" />);
  expect(screen.getByRole('status')).toHaveClass(styles.notice, styles.wiggle);
  unmount();
  render(<Fresh songs={songs} state="ios" />);
  expect(screen.getByRole('status')).toHaveClass(styles.notice);
  expect(screen.getByRole('status')).not.toHaveClass(styles.wiggle);
});

/** The list, empty until "Save" is pressed. */
function SavedLater({ Suggestion }: { Suggestion: typeof InstallSuggestion }) {
  const [saved, setSaved] = useState<SavedSong[]>([]);
  return (
    <>
      <button type="button" onClick={() => setSaved(songs)}>
        Save
      </button>
      <Suggestion songs={saved} state="ios" />
    </>
  );
}

test('wiggles when it first appears, even if the list was open before there were songs', async () => {
  const { render, Fresh } = await afterLoading();
  const { user } = render(<SavedLater Suggestion={Fresh} />);
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Save' }));
  expect(screen.getByRole('status')).toHaveClass(styles.wiggle);
});

test('waits where the reminder about copies is due', () => {
  renderInApp(<InstallSuggestion songs={savedSongs()} state="ios" />);
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});
