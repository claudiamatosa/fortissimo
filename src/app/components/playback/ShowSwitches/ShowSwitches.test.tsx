import { screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { sampleOpen } from '@/test/projects';
import { renderInApp } from '@/test/renderInApp';
import { ShowSwitches } from './ShowSwitches';

afterEach(() => localStorage.clear());

test('offers Music as text only where asked', async () => {
  const { unmount } = renderInApp(<ShowSwitches />, { open: sampleOpen() });
  expect(screen.queryByRole('switch', { name: 'Music as text' })).not.toBeInTheDocument();
  unmount();
  const { user } = renderInApp(<ShowSwitches musicText />, { open: sampleOpen() });
  const music = screen.getByRole('switch', { name: 'Music as text' });
  expect(music).toHaveAttribute('aria-checked', 'false');
  expect(music).not.toHaveAccessibleDescription();
  expect(screen.queryByText(/every song/)).not.toBeInTheDocument();
  await user.click(music);
  expect(music).toHaveAttribute('aria-checked', 'true');
  expect(localStorage.getItem('music-text')).toBe('on');
});

test('keeps Music as text out of what is saved with the song', async () => {
  const { user, store } = renderInApp(<ShowSwitches musicText />, { open: sampleOpen() });
  await user.click(screen.getByRole('switch', { name: 'Music as text' }));
  expect(store.changeSettings).not.toHaveBeenCalled();
});
