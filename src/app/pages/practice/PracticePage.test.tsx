import { evenGrid } from '@claudiamatosa/fortissimo-core/score/grid';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Accompaniment } from '@/logic/project/types';
import { fakeAudio } from '@/test/fakeAudio';
import { countingOpen, mixedMeters, sampleOpen, sheetProject, writtenOpen } from '@/test/projects';
import { renderInApp } from '@/test/renderInApp';
import { PracticePage } from './PracticePage';

// Without the count before the music, which has tests of its own, so that play starts at once.
const settings = (accompaniment: Accompaniment, position = 0) =>
  ({ difficulty: 'Beginner', accompaniment, position, countIn: false }) as const;
const measure = () => screen.getByTestId('measure').textContent;
let audio: ReturnType<typeof fakeAudio>;
beforeEach(() => {
  audio = fakeAudio();
});
afterEach(() => vi.unstubAllGlobals());

test.each([
  ['none', [1]],
  ['original', [1, 0.7]],
  ['backing', [1, 0.7]],
  ['backing-metronome', [1, 0.8, 0.7]],
  ['metronome', [1, 0.8]],
] as const)('plays the violin with "%s", loading nothing else', async (accompaniment, levels) => {
  const { user } = renderInApp(<PracticePage />, {
    open: sampleOpen({ settings: settings(accompaniment) }),
    path: '/practice',
  });
  await user.click(screen.getByRole('button', { name: 'Play' }));
  await waitFor(() => expect(audio.gains.map((g) => g.level)).toEqual(levels));
});

test('plays at the saved volumes, with the saved tone for the violin alone', async () => {
  const sound = { volumes: { violin: 50, recording: 20, metronome: 10 }, tone: 5 };
  const { user } = renderInApp(<PracticePage />, {
    open: sampleOpen({ settings: { ...settings('backing-metronome'), ...sound } }),
    path: '/practice',
  });
  await user.click(screen.getByRole('button', { name: 'Play' }));
  // The tracks start in this order: violin, metronome, backing.
  await waitFor(() => expect(audio.gains.map((g) => g.level)).toEqual([0.5, 0.1, 0.2]));
  expect(audio.filters).toEqual([{ strength: 6 }]);
  await user.click(screen.getByRole('button', { name: /^Sound, / }));
  expect(screen.getByRole('slider', { name: 'Violin volume' })).toHaveValue('50');
});

test.each([
  [[], [1, 0.4]],
  [[1], [0.4]],
  [[2], [1]],
  [[1, 2], []],
] as const)('plays two violins, without those that are muted: %j', async (muted, levels) => {
  const note = { start: 0, length: 960, midi: 72 };
  const open = writtenOpen({ notes: [note], other: { violin: 2, notes: [note] } });
  open.project.settings = { ...settings('none'), muted: [...muted], volumes: { second: 40 } };
  const { user } = renderInApp(<PracticePage />, { open, path: '/practice' });
  await user.click(screen.getByRole('button', { name: 'Play' }));
  await waitFor(() => expect(audio.gains.map((g) => g.level)).toEqual(levels));
  await user.click(screen.getByRole('button', { name: /^Sound, / }));
  for (const violin of [1, 2]) {
    const isHeard = !(muted as readonly number[]).includes(violin);
    expect(screen.getByRole('switch', { name: `Violin ${violin}` })).toHaveAttribute('aria-checked', String(isHeard));
    expect(screen.queryAllByRole('slider', { name: `Violin ${violin} volume` })).toHaveLength(Number(isHeard));
  }
});

test('starts at the saved place and says where that is in the score', () => {
  renderInApp(<PracticePage />, { open: sampleOpen({ settings: settings('none', 5) }), path: '/practice' });
  expect(measure()).toBe('Bar 3 of 8 · Beat 3');
  fireEvent.change(screen.getByRole('slider', { name: 'Position' }), { target: { value: '0' } });
  expect(measure()).toBe('Bar 1 of 8 · Beat 1');
  fireEvent.change(screen.getByRole('slider', { name: 'Position' }), { target: { value: '16' } });
  expect(measure()).toContain('Bar 8 of 8');
});

test('counts bars and beats through changes of time signature', () => {
  const sheet = mixedMeters();
  const song = sheetProject({}, { sheet, grid: evenGrid(sheet), duration: 5.5, settings: settings('none', 5) });
  renderInApp(<PracticePage />, { open: sampleOpen({}, song), path: '/practice' });
  // 4/4, 4/4, then two bars of 3/8 at a crotchet a half second: 5 seconds is the second eighth of the last bar.
  expect(measure()).toBe('Bar 4 of 4 · Beat 2');
});

test('remembers the place that was reached', () => {
  const { store } = renderInApp(<PracticePage />, { open: sampleOpen(), path: '/practice' });
  expect(store.changeSettings).not.toHaveBeenCalled();
  fireEvent.change(screen.getByRole('slider', { name: 'Position' }), { target: { value: '7' } });
  expect(store.changeSettings).toHaveBeenCalledExactlyOnceWith({ position: 7, measure: 4, finished: false });
  // So that the list can say where practice stopped.
  fireEvent.change(screen.getByRole('slider', { name: 'Position' }), { target: { value: '16' } });
  expect(store.changeSettings).toHaveBeenLastCalledWith({ position: 16, measure: 8, finished: true });
});

test('can stop following the notes', async () => {
  const { user } = renderInApp(<PracticePage />, { open: sampleOpen(), path: '/practice' });
  if (!screen.queryByRole('switch')) await user.click(screen.getByRole('button', { name: 'Open Playing help' }));
  const follow = () => screen.getByRole('switch', { name: 'Follow the notes' });
  await user.click(follow());
  expect(follow()).not.toBeChecked();
});

test('plays, changes the speed and the metronome, and repeats from the keyboard', async () => {
  const { user, store } = renderInApp(<PracticePage />, {
    open: sampleOpen({ settings: settings('none') }),
    path: '/practice',
  });
  await user.keyboard('-');
  expect(store.changeSettings).toHaveBeenLastCalledWith({ speed: 119 / 120 });
  await user.keyboard('=');
  expect(store.changeSettings).toHaveBeenLastCalledWith({ speed: 121 / 120 });
  await user.keyboard('m');
  expect(store.changeSettings).toHaveBeenLastCalledWith({ accompaniment: 'metronome' });
  await user.keyboard('r');
  expect(screen.getByRole('button', { name: 'Repeat, Whole piece' })).toBeInTheDocument();
  await user.keyboard('r');
  expect(screen.getByRole('button', { name: 'Repeat, 1 to 4' })).toBeInTheDocument();
  await user.keyboard(' ');
  expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
});

test('copies no recording before one is heard', () => {
  const { read, open } = countingOpen();
  renderInApp(<PracticePage />, { open, path: '/songs/winter/practice' });
  expect(read).toEqual([]);
});

test('plays at the chosen speed, and shows the time that takes', async () => {
  const open = sampleOpen({ settings: { ...settings('none', 5), speed: 0.5 } });
  const { user } = renderInApp(<PracticePage />, { open, path: '/practice' });
  expect(measure()).toBe('Bar 3 of 8 · Beat 3');
  expect(screen.getByTestId('playback-time')).toHaveTextContent('0:10 of 0:32');
  await user.click(screen.getByRole('button', { name: 'Play' }));
  await waitFor(() => expect(audio.sounding[0]?.offset).toBe(10));
});

test('repeats a section that starts where the music is', async () => {
  const { user } = renderInApp(<PracticePage />, {
    open: sampleOpen({ settings: settings('none', 5) }),
    path: '/practice',
  });
  await user.click(screen.getByRole('button', { name: 'Repeat, Off' }));
  await user.click(screen.getByRole('radio', { name: 'Section' }));
  expect(screen.getByRole('button', { name: 'Repeat, 3 to 6' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'End one bar earlier' }));
  await user.click(screen.getByRole('button', { name: 'Play' }));
  expect(await screen.findByRole('button', { name: 'Repeat, 3 to 5' })).toBeInTheDocument();
  await waitFor(() => expect(audio.sounding).toHaveLength(1));
  const [from, to] = audio.sounding[0].loop!;
  expect(from).toBeCloseTo(4);
  expect(to).toBeCloseTo(10, 2);
});

test('repeats the whole piece', async () => {
  const { user } = renderInApp(<PracticePage />, {
    open: sampleOpen({ settings: settings('none') }),
    path: '/practice',
  });
  await user.click(screen.getByRole('button', { name: 'Repeat, Off' }));
  await user.click(screen.getByRole('radio', { name: 'Whole piece' }));
  await user.click(screen.getByRole('button', { name: 'Play' }));
  await waitFor(() => expect(audio.sounding).toHaveLength(1));
  expect(audio.sounding[0].loop).toEqual([0, 16]);
});

test('moves to a note chosen with the keyboard, and reads out the whole note', async () => {
  const { user } = renderInApp(<PracticePage />, {
    open: sampleOpen({ settings: settings('none') }),
    path: '/practice',
  });
  screen.getByRole('region', { name: /^Score, scrollable/ }).focus();
  await user.keyboard('{ArrowRight}{ArrowRight}');
  expect(measure()).toBe('Bar 1 of 8 · Beat 3');
  expect(document.querySelector('[aria-live="polite"]')).toHaveTextContent(/ on the [GDAE] string, Bar 1, beat 3$/);
  await user.keyboard('{ArrowLeft}');
  expect(measure()).toBe('Bar 1 of 8 · Beat 2');
  await user.click(screen.getByRole('button', { name: 'Play' }));
  await waitFor(() => expect(audio.sounding[0]?.offset).toBeCloseTo(0.5, 2));
});

test('keeps playing when the score opens on the full screen and closes', async () => {
  const { user } = renderInApp(<PracticePage />, {
    open: sampleOpen({ settings: settings('none', 5) }),
    path: '/practice',
  });
  await user.click(screen.getByRole('button', { name: 'Play' }));
  await waitFor(() => expect(audio.sounding).toHaveLength(1));
  const [playing] = audio.sounding;
  await user.click(screen.getByRole('button', { name: 'Full screen' }));
  expect(screen.getByRole('heading', { level: 1, name: 'Winter Song' })).toHaveFocus();
  expect(screen.queryByRole('button', { name: /^Speed, / })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Close full screen' }));
  expect(screen.getByRole('button', { name: /^Speed, / })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Full screen' })).toHaveFocus();
  expect(audio.sounding).toEqual([playing]);
});

test('counts one bar in the play button before the music starts, and the count can be stopped', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  try {
    const { user } = renderInApp(<PracticePage />, {
      open: sampleOpen({ settings: { difficulty: 'Beginner', accompaniment: 'none', position: 0 } }),
      path: '/practice',
    });
    await user.click(screen.getByRole('button', { name: 'Play' }));
    // The song is at 120, in four: a click every half second.
    const counting = screen.getByRole('button', { name: 'Stop the count, 1 of 4' });
    expect(counting).toHaveTextContent('1');
    expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(1100));
    expect(screen.getByRole('button', { name: 'Stop the count, 3 of 4' })).toHaveTextContent('3');
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(await screen.findByRole('button', { name: 'Pause' })).toBeInTheDocument();

    // Pressed during the count, nothing plays.
    await user.click(screen.getByRole('button', { name: 'Pause' }));
    await user.click(screen.getByRole('button', { name: 'Play' }));
    await user.click(screen.getByRole('button', { name: /^Stop the count/ }));
    await act(() => vi.advanceTimersByTimeAsync(3000));
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
  } finally {
    vi.useRealTimers();
  }
});

test('starts at once where the count is turned off, and the Sound settings turn it off', async () => {
  const { user, store } = renderInApp(<PracticePage />, {
    open: sampleOpen({ settings: settings('none') }),
    path: '/practice',
  });
  await user.click(screen.getByRole('button', { name: 'Play' }));
  expect(await screen.findByRole('button', { name: 'Pause' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /^Sound, / }));
  const count = screen.getByRole('switch', { name: 'Count in' });
  expect(count).not.toBeChecked();
  await user.click(count);
  expect(store.changeSettings).toHaveBeenLastCalledWith({ countIn: true });
});
