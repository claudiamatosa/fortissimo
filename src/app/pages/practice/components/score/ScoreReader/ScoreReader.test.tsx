import { act, screen } from '@testing-library/react';
import { type ComponentProps, useState } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { sampleOpen, sheetProject } from '@/test/projects';
import { renderInApp } from '@/test/renderInApp';
import { ScoreReader } from './ScoreReader';

const played = vi.hoisted(() => [] as number[]);
vi.mock('@/logic/audio/noteSound', () => ({
  NoteSound: class {
    play(midi: number) {
      played.push(midi);
    }
    close() {}
  },
}));
beforeEach(() => {
  played.length = 0;
});
afterEach(() => localStorage.clear());

/** Turns Music as text on or off, as its switch does from anywhere on the page. */
const musicText = (on: boolean) =>
  act(() => {
    localStorage.setItem('music-text', on ? 'on' : 'off');
    window.dispatchEvent(new Event('music-text-changed'));
  });

/** What a screen reader is told, from the part of the page that is read out when it changes. */
const announced = () => document.querySelector('[aria-live="polite"]')?.textContent ?? '';
type Props = ComponentProps<typeof ScoreReader>;
let change: (props: Props) => void = () => {};
function Host(initial: Props) {
  const [props, setProps] = useState(initial);
  change = setProps;
  return <ScoreReader {...props} />;
}
/** Renders inside the app, with props that can change as Practice changes them. */
const hosted = (props: Props) => {
  const view = renderInApp(<Host {...props} />, { open: sampleOpen() });
  return { ...view, rerender: (next: Props) => act(() => change(next)) };
};

const LABEL = 'Full violin score for Winter Song. You can read every note in words with Music as text, under Show.';

test('shows the whole score in an area the keyboard can scroll', () => {
  renderInApp(<ScoreReader position={0} />, { open: sampleOpen() });
  const reader = screen.getByRole('region', { name: 'Full score' });
  expect(reader).toHaveTextContent('Winter Song');
  expect(screen.getByRole('region', { name: /^Score, scrollable/ })).toHaveAttribute('tabindex', '0');
  expect(screen.getByRole('button', { name: 'Level, Beginner' })).toBeInTheDocument();
  expect(screen.getByRole('img', { name: LABEL })).toBeInTheDocument();
});

test('has no level for a song from sheet music', () => {
  renderInApp(<ScoreReader position={0} />, { open: sampleOpen({}, sheetProject()) });
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

const NOTE = 960;

test('chooses notes with the arrow keys', async () => {
  const onChoose = vi.fn();
  const { user } = renderInApp(<ScoreReader position={NOTE} place="Bar 1" onChoose={onChoose} />, {
    open: sampleOpen(),
  });
  const { notes } = sampleOpen().score;
  const at = notes.findIndex((n) => n.start === NOTE);
  screen.getByRole('region', { name: /^Score, scrollable/ }).focus();
  expect(screen.getByRole('region', { name: /^Score, scrollable/ })).toHaveFocus();
  await user.keyboard('{ArrowRight}');
  expect(onChoose).toHaveBeenLastCalledWith(notes[at + 1].start);
  await user.keyboard('{ArrowLeft}');
  expect(onChoose).toHaveBeenLastCalledWith(notes[at - 1].start);
  onChoose.mockClear();
  await user.keyboard('{ArrowDown}{Control>}{ArrowRight}{/Control}');
  expect(onChoose).not.toHaveBeenCalled();
});

test('reads out the place once playback is at the chosen note', async () => {
  const reader = (position: number) => <ScoreReader position={position} place="Bar 1 of 8 · Beat 1" />;
  const { user } = renderInApp(reader(NOTE), { open: sampleOpen() });
  expect(screen.queryByText('Bar 1 of 8 · Beat 1')).not.toBeInTheDocument();
  screen.getByRole('region', { name: /^Score, scrollable/ }).focus();
  await user.keyboard('{ArrowLeft}');
  // Playback has not moved, as nothing here moves it.
  expect(screen.queryByText('Bar 1 of 8 · Beat 1')).not.toBeInTheDocument();
});

test('is only the music when it is on the full screen', () => {
  renderInApp(<ScoreReader position={0} full />, { open: sampleOpen() });
  expect(screen.getByRole('region', { name: /^Score, scrollable/ })).toBeInTheDocument();
  expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  expect(screen.getByRole('img', { name: LABEL })).toBeInTheDocument();
});

test('opens the original from the top right, only when the song has a link', () => {
  const { unmount } = renderInApp(<ScoreReader position={0} />, { open: sampleOpen() });
  expect(screen.queryByRole('link', { name: 'View original' })).not.toBeInTheDocument();
  unmount();
  renderInApp(<ScoreReader position={0} />, { open: sampleOpen({ link: 'https://example.org/winter' }) });
  expect(screen.getByRole('link', { name: 'View original' })).toHaveAttribute('href', 'https://example.org/winter');
});

test('reads out the whole note once playback is at the chosen note', async () => {
  const { notes } = sampleOpen().score;
  const at = notes.findIndex((n) => n.start === NOTE);
  const next = notes[at + 1]!.start;
  const { user, rerender } = hosted({ position: NOTE, onChoose: () => {} });
  screen.getByRole('region', { name: /^Score, scrollable/ }).focus();
  await user.keyboard('{ArrowRight}');
  rerender({ position: next, onChoose: () => {} });
  expect(announced()).toMatch(
    /^[A-G][♯♭]?\d, \w.*, (open string|\w+ finger) on the [GDAE] string, .*Bar \d+, beat \d+$/,
  );
});

test('plays the chosen note', async () => {
  const { notes } = sampleOpen().score;
  const at = notes.findIndex((n) => n.start === NOTE);
  const { user } = renderInApp(<ScoreReader position={NOTE} onChoose={() => {}} />, { open: sampleOpen() });
  screen.getByRole('region', { name: /^Score, scrollable/ }).focus();
  await user.keyboard('{ArrowRight}');
  expect(played).toEqual([notes[at + 1]!.midi]);
});

test('says where playback stopped', () => {
  const place = 'Bar 12 of 20 · Beat 3';
  const { rerender } = hosted({ position: NOTE, playing: true, place });
  expect(announced()).toBe('');
  rerender({ position: NOTE, playing: false, place });
  expect(announced()).toBe('Stopped at Bar 12 of 20 · Beat 3');
});

test('says nothing while playing', () => {
  const { notes } = sampleOpen().score;
  const { rerender } = hosted({ position: notes[0]!.start, playing: true, place: 'Bar 1' });
  for (const note of notes.slice(1, 4)) {
    rerender({ position: note.start, playing: true, place: 'Bar 1' });
    expect(announced()).toBe('');
  }
});

test('shows the music as text in place of the drawn score when the switch is on', () => {
  localStorage.setItem('music-text', 'on');
  const { unmount } = renderInApp(<ScoreReader position={0} />, { open: sampleOpen() });
  expect(screen.queryByRole('img', { name: LABEL })).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 3, name: 'Bar 1' })).toBeInTheDocument();
  unmount();
  renderInApp(<ScoreReader position={0} full />, { open: sampleOpen() });
  expect(screen.queryByRole('img', { name: LABEL })).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 3, name: 'Bar 1' })).toBeInTheDocument();
});

test('moves focus with the arrow keys in the text', async () => {
  localStorage.setItem('music-text', 'on');
  const { notes } = sampleOpen().score;
  const at = notes.findIndex((n) => n.start === NOTE);
  const next = notes[at + 1]!.start;
  const onChoose = vi.fn();
  const { user, rerender } = hosted({ position: NOTE, onChoose });
  screen.getByRole('region', { name: /^Score, scrollable/ }).focus();
  await user.keyboard('{ArrowRight}');
  expect(onChoose).toHaveBeenLastCalledWith(next);
  rerender({ position: next, onChoose });
  expect(document.activeElement).toHaveAttribute('data-note-start', String(next));
  // The button says the note when it has focus, so it isn't read out twice.
  expect(announced()).toBe('');
  await user.keyboard('{ArrowLeft}');
  expect(onChoose).toHaveBeenLastCalledWith(NOTE);
});

test('keeps playing when the switch is turned on', () => {
  const onChoose = vi.fn();
  const { notes } = sampleOpen().score;
  hosted({ position: notes[2]!.start + 1, playing: true, onChoose });
  musicText(true);
  const current = screen.getAllByRole('button').filter((b) => b.getAttribute('aria-current') === 'true');
  expect(current).toHaveLength(1);
  expect(current[0]).toHaveAttribute('data-note-start', String(notes[2]!.start));
  expect(onChoose).not.toHaveBeenCalled();
});

test('leaves the focus where it is when the switch is turned on after the arrow keys', async () => {
  const { user } = hosted({ position: NOTE, onChoose: () => {} });
  const area = screen.getByRole('region', { name: /^Score, scrollable/ });
  area.focus();
  await user.keyboard('{ArrowRight}');
  musicText(true);
  expect(document.activeElement).toBe(area);
});

test('says nothing more when playback moves while stopped', () => {
  const { rerender } = hosted({ position: NOTE, playing: true, place: 'Bar 1 of 8 · Beat 2' });
  rerender({ position: NOTE, playing: false, place: 'Bar 1 of 8 · Beat 2' });
  expect(announced()).toBe('Stopped at Bar 1 of 8 · Beat 2');
  rerender({ position: NOTE * 8, playing: false, place: 'Bar 3 of 8 · Beat 1' });
  expect(announced()).toBe('');
});

test('credits a starter piece at the end of the music, and nothing else', () => {
  const { unmount } = renderInApp(<ScoreReader position={0} />, { open: sampleOpen({ starter: 'ode-to-joy' }) });
  expect(screen.getByTestId('piece-credit')).toHaveTextContent('Typeset for fortissimo from Beethovens Werke');
  unmount();
  renderInApp(<ScoreReader position={0} />, { open: sampleOpen() });
  expect(screen.queryByTestId('piece-credit')).not.toBeInTheDocument();
});
