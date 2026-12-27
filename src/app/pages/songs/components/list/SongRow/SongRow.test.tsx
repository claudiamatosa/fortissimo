import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { SavedSong } from '@/logic/project/library';
import { renderInApp } from '@/test/renderInApp';
import { savedSong } from '@/test/songs';
import { SongRow } from './SongRow';

const show = (song: SavedSong = savedSong()) =>
  renderInApp(
    <table>
      <tbody>
        <SongRow song={song} />
      </tbody>
    </table>,
  );
const menu = () => screen.getByRole('button', { name: 'More for Ode to Joy' });
beforeEach(() => void vi.setSystemTime(new Date(2026, 11, 8, 18)));
afterEach(() => void vi.useRealTimers());

test('says what the song is like', () => {
  show();
  expect(screen.getAllByRole('cell').map((cell) => cell.textContent?.trim())).toEqual([
    'L. van Beethoven',
    'Sheet music',
    'D major',
    'Andante, 100',
    '0:40',
    'Today, bar 9',
    '',
  ]);
});

test.each([
  [{ openedAt: new Date(2026, 11, 7, 23, 59).getTime() }, 'Yesterday, bar 9'],
  [{ openedAt: new Date(2026, 11, 4).getTime(), finished: true }, 'Friday, finished'],
  [{ openedAt: new Date(2026, 10, 2).getTime(), measure: undefined }, 'November 2'],
])('says when it was open last, and where practice stopped', (over, text) => {
  show(savedSong(over));
  expect(screen.getByText(text)).toBeInTheDocument();
});

test('opens the song for practice with its play button', async () => {
  const { user, path } = show();
  const link = screen.getByRole('link', { name: 'Ode to Joy' });
  await user.click(link.querySelector('svg')!);
  expect(path()).toBe('/songs/ode/practice');
});

test('edits the name with the keyboard alone', async () => {
  const { user, store } = show();
  await user.click(menu());
  await user.click(screen.getByRole('button', { name: 'Edit details' }));
  await user.keyboard('  Slow version {Enter}');
  expect(store.editSong).toHaveBeenCalledWith('ode', { title: 'Slow version', composer: 'L. van Beethoven' });
  expect(menu()).toHaveFocus();
});

test.each(['{Escape}', '{Backspace}{Enter}', '{Enter}'])('keeps the name after %s', async (keys) => {
  const { user, store } = show();
  await user.click(menu());
  await user.click(screen.getByRole('button', { name: 'Edit details' }));
  await user.keyboard(keys);
  expect(store.editSong).not.toHaveBeenCalled();
  expect(screen.getByRole('link', { name: 'Ode to Joy' })).toBeInTheDocument();
});

test('edits who the song is by', async () => {
  const { user, store } = show();
  await user.click(menu());
  await user.click(screen.getByRole('button', { name: 'Edit details' }));
  const by = screen.getByRole('textbox', { name: 'By' });
  await user.clear(by);
  await user.type(by, 'Beethoven{Enter}');
  expect(store.editSong).toHaveBeenCalledWith('ode', { title: 'Ode to Joy', composer: 'Beethoven' });
});

test('keeps the row as it is while its details are edited', async () => {
  const { user } = show();
  const cells = () => screen.getAllByRole('cell').length;
  const before = cells();
  await user.click(menu());
  await user.click(screen.getByRole('button', { name: 'Edit details' }));
  expect(cells()).toBe(before);
  expect(screen.getByText('Today, bar 9')).toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: 'Song name' })).toHaveFocus();
  await user.tab();
  expect(screen.getByRole('textbox', { name: 'By' })).toHaveFocus();
});

test('saves and cancels with the buttons', async () => {
  const { user, store } = show();
  const edit = async (button: string) => {
    await user.click(menu());
    await user.click(screen.getByRole('button', { name: 'Edit details' }));
    await user.keyboard('Slow');
    await user.click(screen.getByRole('button', { name: button }));
    expect(menu()).toHaveFocus();
  };
  await edit('Cancel');
  expect(store.editSong).not.toHaveBeenCalled();
  await edit('Save');
  expect(store.editSong).toHaveBeenCalledExactlyOnceWith('ode', { title: 'Slow', composer: 'L. van Beethoven' });
});

test('can leave out who the song is by', async () => {
  const { user, store } = show();
  await user.click(menu());
  await user.click(screen.getByRole('button', { name: 'Edit details' }));
  await user.clear(screen.getByRole('textbox', { name: 'By' }));
  await user.keyboard('{Enter}');
  expect(store.editSong).toHaveBeenCalledWith('ode', { title: 'Ode to Joy', composer: undefined });
});

describe('a name or composer too long for the line', () => {
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(500);
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(100);
  });
  afterEach(() => void vi.restoreAllMocks());
  const whole = () => screen.queryByTestId('whole-title');

  test('shows all of the name and the composer on hover, until the pointer leaves', async () => {
    const { user } = show();
    const link = screen.getByRole('link', { name: 'Ode to Joy' });
    await user.hover(link);
    expect(whole()).toHaveTextContent('Ode to JoyL. van Beethoven');
    expect(whole()).toHaveAttribute('aria-hidden', 'true');
    await user.unhover(link);
    expect(whole()).not.toBeInTheDocument();
  });

  test('shows them on keyboard focus, and Escape hides them', async () => {
    const { user } = show();
    await user.tab();
    expect(screen.getByRole('link', { name: 'Ode to Joy' })).toHaveFocus();
    expect(whole()).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(whole()).not.toBeInTheDocument();
  });

  test('shows them on the first tap on the name, and opens the song on the next', async () => {
    const { user, path } = show();
    const name = screen.getAllByText('Ode to Joy')[0];
    await user.pointer({ keys: '[TouchA]', target: name });
    expect(whole()).toBeInTheDocument();
    expect(path()).not.toBe('/songs/ode/practice');
    await user.pointer({ keys: '[TouchA]', target: name });
    expect(path()).toBe('/songs/ode/practice');
  });

  test('opens the song at once on a tap on the play button', async () => {
    const { user, path } = show();
    const button = screen.getByRole('link', { name: 'Ode to Joy' }).querySelector('svg')!;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(50, 50, 10, 10));
    await user.pointer({ keys: '[TouchA]', target: button });
    expect(path()).toBe('/songs/ode/practice');
  });

  test('hides them on a tap elsewhere', async () => {
    const { user } = show();
    await user.pointer({ keys: '[TouchA]', target: screen.getAllByText('Ode to Joy')[0] });
    expect(whole()).toBeInTheDocument();
    await user.pointer({ keys: '[TouchA]', target: document.body });
    expect(whole()).not.toBeInTheDocument();
  });
});

test('shows nothing more when the name and the composer fit', async () => {
  const { user } = show();
  await user.hover(screen.getByRole('link', { name: 'Ode to Joy' }));
  expect(screen.queryByTestId('whole-title')).not.toBeInTheDocument();
});
