import { act, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { renderInApp } from '@/test/renderInApp';
import { savedSongs } from '@/test/songs';
import { Settings } from './Settings';

beforeEach(() => localStorage.clear());

test('opens from the gear, which is named Settings', async () => {
  const { user } = renderInApp(<Settings />, { songs: savedSongs() });
  const gear = screen.getByRole('button', { name: 'Settings' });
  expect(gear).toHaveAttribute('aria-expanded', 'false');
  await user.click(gear);
  expect(screen.getByRole('group', { name: 'Settings' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Colours' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: '4 songs use 24 MB' })).toBeInTheDocument();
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('group', { name: 'Settings' })).not.toBeInTheDocument();
  expect(gear).toHaveFocus();
});

test('switches the shortcuts off', async () => {
  const { user } = renderInApp(<Settings />);
  await user.click(screen.getByRole('button', { name: 'Settings' }));
  await user.click(screen.getByRole('switch', { name: 'Shortcuts with one key' }));
  expect(localStorage.getItem('shortcuts')).toBe('off');
});

test('offers installing between the music tools and updates when the browser allows it', async () => {
  const { user } = renderInApp(<Settings />);
  await user.click(screen.getByRole('button', { name: 'Settings' }));
  expect(screen.queryByRole('heading', { name: 'Install' })).not.toBeInTheDocument();
  act(() => {
    window.dispatchEvent(
      Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
        prompt: vi.fn().mockResolvedValue(undefined),
        userChoice: Promise.resolve({ outcome: 'accepted' }),
      }),
    );
  });
  const install = screen.getByRole('heading', { name: 'Install' });
  const updates = screen.getByRole('heading', { name: 'Updates' });
  expect(install.compareDocumentPosition(updates) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});
