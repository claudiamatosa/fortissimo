import { gridOf } from '@claudiamatosa/fortissimo-core/score/grid';
import type { Score } from '@claudiamatosa/fortissimo-core/score/types';
import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { sampleOpen, sheetProject } from '@/test/projects';
import { renderInApp } from '@/test/renderInApp';
import { SpeedPanel } from './SpeedPanel';

const show = async (speed?: number) => {
  const open = sampleOpen({ settings: { difficulty: 'Beginner', accompaniment: 'none', position: 0, speed } });
  const view = renderInApp(<SpeedPanel />, { open });
  await view.user.click(screen.getByRole('button', { name: /^Speed, / }));
  return view;
};

test('says the speed, and opens on the tempo names within reach, the slowest first', async () => {
  await show();
  expect(screen.getByRole('button', { name: 'Speed, Allegro, 120' })).toBeInTheDocument();
  expect(screen.getAllByRole('radio').map((r) => r.closest('label')?.textContent?.replace(/\s+/g, ' ').trim())).toEqual(
    ['Adagio70', 'Andante88', 'Moderato112', 'Original120', 'Allegro132', 'Presto180'],
  );
  expect(screen.getByRole('radio', { name: /Original/ })).toBeChecked();
});

test('changes to a tempo name, and back to exactly the speed of the song', async () => {
  const { user, store, unmount } = await show();
  await user.click(screen.getByRole('radio', { name: /Adagio/ }));
  expect(store.changeSettings).toHaveBeenLastCalledWith({ speed: 70 / 120 });
  unmount();
  const slow = await show(70 / 120);
  expect(screen.getByRole('button', { name: 'Speed, Adagio, 70' })).toBeInTheDocument();
  expect(screen.getByRole('radio', { name: /Adagio/ })).toBeChecked();
  await slow.user.click(screen.getByRole('radio', { name: /Original/ }));
  expect(slow.store.changeSettings).toHaveBeenLastCalledWith({ speed: 1 });
});

test('changes one beat a minute at a time, and stops at the slowest', async () => {
  const { user, store, unmount } = await show();
  await user.click(screen.getByRole('button', { name: 'Slower' }));
  expect(store.changeSettings).toHaveBeenLastCalledWith({ speed: 119 / 120 });
  await user.click(screen.getByRole('button', { name: 'Faster' }));
  expect(store.changeSettings).toHaveBeenLastCalledWith({ speed: 121 / 120 });
  unmount();
  await show(0.5);
  expect(screen.getByRole('button', { name: 'Slower' })).toBeDisabled();
  expect(screen.queryByRole('radio', { checked: true })).not.toBeInTheDocument();
});

describe('with movements', () => {
  const open = () => {
    const song = sheetProject();
    const sheet = {
      ...song.sheet!,
      movements: [
        { measure: 0, title: 'I. Allegro' },
        { measure: 2, title: 'II. Adagio', bpm: 70 },
      ],
    };
    return sampleOpen({}, { ...song, sheet, grid: gridOf(sheet), settings: { ...song.settings, speeds: { 0: 0.8 } } });
  };
  const movements = (current: number) => ({
    parts: [
      { measure: 0, label: 'I. Allegro' },
      { measure: 2, label: 'II. Adagio' },
    ],
    current,
    go: vi.fn(),
    next: vi.fn(),
    previous: vi.fn(),
  });

  test('says which movement the speed is for, and changes only that one', async () => {
    const { user, store } = renderInApp(<SpeedPanel movements={movements(1)} />, { open: open() });
    await user.click(screen.getByRole('button', { name: 'Speed, Adagio, 70' }));
    expect(screen.getByText('Speed of II. Adagio')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Slower' }));
    expect(store.changeSettings).toHaveBeenLastCalledWith({ speeds: { 0: 0.8, 2: 69 / 70 } });
  });

  test('sets the speed of one movement in the music while composing', async () => {
    const { user, store } = renderInApp(<SpeedPanel composing movements={movements(1)} />, { open: open() });
    await user.click(screen.getByRole('button', { name: /^Speed, / }));
    await user.click(screen.getByRole('radio', { name: /Andante/ }));
    const score = vi.mocked(store.changeScore).mock.lastCall![0] as Score;
    expect(score.movements?.[1].bpm).toBe(88);
    expect(score.bpm).toBe(open().score.bpm);
  });
});

describe('on a phone', () => {
  beforeEach(() =>
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} })),
  );
  afterEach(() => vi.unstubAllGlobals());

  test('opens in a sheet with a title, which stays open while the speed changes', async () => {
    const { user, store } = renderInApp(<SpeedPanel />, { open: sampleOpen() });
    await user.click(screen.getByRole('button', { name: /^Speed, / }));
    const sheet = within(screen.getByRole('dialog', { name: 'Speed' }));
    expect(sheet.getByRole('heading', { name: 'Speed' })).toBeInTheDocument();
    await user.click(sheet.getByRole('button', { name: 'Slower' }));
    expect(store.changeSettings).toHaveBeenLastCalledWith({ speed: 119 / 120 });
    await user.click(sheet.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
