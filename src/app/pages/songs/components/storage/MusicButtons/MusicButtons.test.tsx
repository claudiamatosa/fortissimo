import { screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { renderInApp } from '@/test/renderInApp';
import { savedSong } from '@/test/songs';
import { MusicButtons } from './MusicButtons';

const now = Date.now();
const copied = savedSong({ id: 'ode', title: 'Ode to Joy', copy: { at: now } });
const without = savedSong({ id: 'north', title: 'Northbound' });

const small = (matches: boolean) =>
  vi.stubGlobal('matchMedia', (media: string) => ({ matches, media, addEventListener() {}, removeEventListener() {} }));
afterEach(() => vi.unstubAllGlobals());

test('opens the list of music with the songs that have no copy ticked', async () => {
  const { user } = renderInApp(<MusicButtons songs={[copied, without]} />);
  await user.click(screen.getByRole('button', { name: 'Save music' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Save music to your computer' }));
  expect(dialog.getByRole('checkbox', { name: /Northbound/ })).toBeChecked();
  expect(dialog.getByRole('checkbox', { name: /Ode to Joy/ })).not.toBeChecked();
  await user.click(dialog.getByRole('button', { name: 'Cancel' }));
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('ticks all of it when every song has a copy', async () => {
  const { user } = renderInApp(<MusicButtons songs={[copied]} />);
  await user.click(screen.getByRole('button', { name: 'Save music' }));
  expect(screen.getByRole('checkbox', { name: '1 piece' })).toBeChecked();
});

test('opens saved music', async () => {
  const { user, store } = renderInApp(<MusicButtons songs={[copied]} />);
  const file = new File(['x'], 'music.fortissimo');
  await user.upload(screen.getByLabelText('Open saved music'), file);
  expect(store.openFile).toHaveBeenCalledExactlyOnceWith(file, undefined);
});

test('keeps the two behind one button on a phone', async () => {
  small(true);
  const { user } = renderInApp(<MusicButtons songs={[without]} />);
  expect(screen.queryByRole('button', { name: 'Save music' })).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Save or open music' }));
  expect(screen.getByLabelText('Open saved music')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Save music' }));
  expect(screen.getByRole('dialog', { name: 'Save music to your computer' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Save or open music' })).toHaveAttribute('aria-expanded', 'false');
});
