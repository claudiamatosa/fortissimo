import { fireEvent, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import type { Accompaniment, PracticeSettings } from '@/logic/project/types';
import { sampleOpen, sheetProject } from '@/test/projects';
import { renderInApp } from '@/test/renderInApp';
import { SoundControls } from './SoundControls';

const show = (accompaniment: Accompaniment, settings: Partial<PracticeSettings> = {}) =>
  renderInApp(<SoundControls />, {
    open: sampleOpen({ settings: { difficulty: 'Beginner', accompaniment, position: 0, ...settings } }),
  });
const sliders = () =>
  screen.getAllByRole('slider').map((s) => `${s.getAttribute('aria-label')}: ${s.getAttribute('aria-valuetext')}`);

const VIOLIN = 'Violin volume: 100%';
const TONE = 'Violin tone: Natural';
test.each([
  ['none', [VIOLIN, TONE]],
  ['original', [VIOLIN, 'Original mix volume: 70%', TONE]],
  ['backing', [VIOLIN, 'Backing volume: 70%', TONE]],
  ['backing-metronome', [VIOLIN, 'Backing volume: 70%', 'Metronome volume: 80%', TONE]],
  ['original-metronome', [VIOLIN, 'Original mix volume: 70%', 'Metronome volume: 80%', TONE]],
  ['metronome', [VIOLIN, 'Metronome volume: 80%', TONE]],
] as const)('shows only the sounds that are heard with "%s"', (accompaniment, expected) => {
  show(accompaniment);
  expect(sliders()).toEqual(expected);
});

const move = (name: string, value: string) =>
  fireEvent.change(screen.getByRole('slider', { name }), { target: { value } });

test('changes one volume and keeps the others', () => {
  const { store } = show('metronome', { volumes: { violin: 55 } });
  move('Metronome volume', '85');
  expect(store.changeSettings).toHaveBeenLastCalledWith({ volumes: { violin: 55, metronome: 85 } });
});

test('puts the metronome together with any recording, or with none', async () => {
  const { user, store, unmount } = show('original');
  await user.click(screen.getByRole('switch', { name: 'Metronome' }));
  expect(store.changeSettings).toHaveBeenLastCalledWith({ accompaniment: 'original-metronome' });
  unmount();
  const both = show('backing-metronome');
  expect(screen.getByRole('switch', { name: 'Metronome' })).toBeChecked();
  await both.user.click(screen.getByRole('radio', { name: 'No backing' }));
  expect(both.store.changeSettings).toHaveBeenLastCalledWith({ accompaniment: 'metronome' });
});

test('offers only the recordings there are', () => {
  renderInApp(<SoundControls />, { open: sampleOpen({}, sheetProject({ piano: false })) });
  expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  expect(screen.getByRole('switch', { name: 'Metronome' })).toBeChecked();
});

test('offers to match the recording, only once the score no longer runs beside it', async () => {
  const { unmount } = show('backing');
  expect(screen.queryByRole('switch', { name: 'Match the score' })).not.toBeInTheDocument();
  unmount();
  const { user, store } = renderInApp(<SoundControls />, { open: { ...sampleOpen(), leavesRecording: true } });
  await user.click(screen.getByRole('switch', { name: 'Match the score' }));
  expect(store.changeSettings).toHaveBeenCalledExactlyOnceWith({ followScore: true });
});

test('gives the original and the backing the same volume', () => {
  const { store, unmount } = show('original', { volumes: { recording: 20 } });
  expect(sliders()).toContain('Original mix volume: 20%');
  fireEvent.change(screen.getByRole('slider', { name: 'Original mix volume' }), { target: { value: '0' } });
  expect(store.changeSettings).toHaveBeenLastCalledWith({ volumes: { recording: 0 } });
  unmount();
  show('backing', { volumes: { recording: 20 } });
  expect(sliders()).toContain('Backing volume: 20%');
});

test('makes the violin warmer or brighter, and says by how much', () => {
  const { store, unmount } = show('none');
  move('Violin tone', '-1');
  expect(store.changeSettings).toHaveBeenLastCalledWith({ tone: -1 });
  unmount();
  const warm = show('none', { tone: -5 });
  expect(sliders()).toContain('Violin tone: Warmer 5');
  warm.unmount();
  show('none', { tone: 2 });
  expect(sliders()).toContain('Violin tone: Brighter 2');
});
