import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { App } from '@/app/App';
import { createRouter } from '@/app/routing/router';
import english from '@/i18n/en.json';
import { I18nProvider } from '@/i18n/I18nProvider';
import type { Engine } from '@/logic/engine/types';
import { applyHistory } from '@/logic/project/history';
import type { Library } from '@/logic/project/library';
import type { Project } from '@/logic/project/types';
import { fakeAudio } from '@/test/fakeAudio';
import { fakeMicrophone, tones } from '@/test/fakeMicrophone';

/** New songs have 84 crotchets a minute. */
let beat = 60 / 84;
const SOON = 0.15;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  vi.stubGlobal('scrollTo', () => {});
  localStorage.setItem('microphone-explained', '1');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

async function compose({ problem }: { problem?: string } = {}) {
  const microphone = fakeMicrophone(fakeAudio(), { problem });
  history.replaceState(null, '', '#/');
  const save = vi.fn<Library['save']>(async () => {});
  const library = {
    list: async () => [],
    open: async () => undefined,
    voices: async () => ({}),
    save,
  } as unknown as Library;
  render(
    <I18nProvider locale="en" messages={english}>
      <App router={createRouter({} as Engine, library, { read: () => new Promise(() => {}) })} />
    </I18nProvider>,
  );
  const user = userEvent.setup();
  await user.click((await screen.findAllByRole('button', { name: 'Compose' }))[0]);
  await screen.findByRole('application');
  const song = () => save.mock.lastCall?.[0] as Project | undefined;
  const score = () => applyHistory(song()!.sheet!, song()!.edits!.Beginner);
  beat = 60 / (song()?.sheet?.bpm ?? 84);
  const press = (name: string) => user.click(screen.getByRole('button', { name }));
  const hear = (sound: Float32Array) =>
    act(async () => {
      microphone.hear(sound);
      vi.advanceTimersByTime(60);
    });
  return {
    user,
    save,
    song,
    score,
    press,
    hear,
    microphone,
    /** A bar of silence for the clicks, then these notes, each a beat long. */
    record: async (pitches: number[]) => {
      await press('Record');
      await hear(tones([0], SOON + 4 * beat));
      await hear(tones(pitches, beat));
      await hear(tones([0], 0.5));
    },
    written: () => score().notes.map((n) => [n.start / 960, n.midi]),
  };
}

test('counts, shows the notes while someone sings, and writes them with their sound', async () => {
  const { press, hear, written, song, save, score, microphone } = await compose();
  await press('Record');
  expect(screen.getByRole('button', { name: 'Stop recording' })).toHaveTextContent('4');
  expect(screen.getByText('Starts at bar 1')).toBeInTheDocument();
  await hear(tones([0], SOON + 2.5 * beat));
  expect(screen.getByRole('button', { name: 'Stop recording' })).toHaveTextContent('2');
  await hear(tones([0], 1.5 * beat));
  await hear(tones([62, 64, 66, 67, 69], beat));
  expect(screen.getByText('Recording')).toBeInTheDocument();
  expect(screen.getByText('Bar 2')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Play' })).toBeDisabled();
  expect(save).not.toHaveBeenCalled();
  await hear(tones([0], 0.5));
  await press('Stop recording');
  expect(microphone.track.stopped).toBe(true);
  expect(written()).toEqual([62, 64, 66, 67, 69].map((midi, i) => [i, midi]));
  expect(score().key.fifths).toBeGreaterThan(0);
  expect(song()!.takes).toHaveLength(1);
  expect(Object.keys(song()!.voices!)).toEqual([song()!.takes![0].id]);
  expect(screen.getByText('5 notes written.')).toBeInTheDocument();
});

test('goes on after the last note, and is one step to undo', async () => {
  const { user, record, press, written, score, song } = await compose();
  await record([62, 64, 66, 67, 69]);
  await press('Stop recording');
  await record([74, 73]);
  await press('Stop recording');
  expect(written().slice(4)).toEqual([
    [4, 69],
    [8, 74],
    [9, 73],
  ]);
  expect(song()!.takes).toHaveLength(2);
  await user.click(screen.getAllByRole('button', { name: 'Undo' })[0]);
  expect(score().notes).toHaveLength(5);
  // Redo can still bring it back.
  expect(song()!.takes).toHaveLength(2);
});

test('writes it again as it was sung, until something else changes', async () => {
  const { user, record, press, song, score } = await compose();
  await record([62, 64, 66, 67]);
  await press('Stop recording');
  await user.click(screen.getByRole('radio', { name: 'As sung' }));
  expect(screen.getByRole('radio', { name: 'As sung' })).toBeChecked();
  expect(song()!.edits!.Beginner!.present!.changes).toBe(1);
  expect(Object.keys(song()!.voices!)).toHaveLength(1);
  await press('Add bar');
  expect(score().notes).toHaveLength(4);
  expect(screen.queryByRole('radio', { name: 'As sung' })).not.toBeInTheDocument();
});

test('deletes the sound and keeps the notes', async () => {
  const { record, press, song, score } = await compose();
  await record([62, 64]);
  await press('Stop recording');
  await press('Delete the sound');
  expect(song()).toMatchObject({ takes: [], voices: {} });
  expect(score().notes).toHaveLength(2);
  expect(screen.getByText('The sound is deleted. The notes are still here.')).toBeInTheDocument();
});

test('changes nothing when nothing is heard, or when it stops while counting', async () => {
  const { record, press, save } = await compose();
  await press('Record');
  await press('Stop recording');
  expect(screen.getByRole('button', { name: 'Record' })).toBeInTheDocument();
  await record([0, 0]);
  await press('Stop recording');
  expect(screen.getByText(/^No notes were heard/)).toBeInTheDocument();
  expect(save).not.toHaveBeenCalled();
  await press('Done');
  expect(screen.queryByText(/^No notes were heard/)).not.toBeInTheDocument();
});

test('says when the microphone is refused', async () => {
  const { press } = await compose({ problem: 'NotAllowedError' });
  await press('Record');
  expect(await screen.findByText(/^The microphone isn’t allowed/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
});

test('explains where the sound stays before the first recording', async () => {
  localStorage.clear();
  const { press, microphone } = await compose();
  await press('Record');
  expect(screen.getByRole('dialog', { name: 'Record into this page' })).toHaveTextContent(/stays on this device/);
  await press('Not now');
  expect(microphone.ask).not.toHaveBeenCalled();
  await press('Record');
  await press('Use the microphone');
  expect(microphone.ask).toHaveBeenCalledOnce();
  await press('Stop recording');
  await press('Record');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('writes what was recorded when the microphone is taken away', async () => {
  const { record, microphone, score } = await compose();
  await record([62, 64]);
  await act(async () => microphone.track.onended!());
  expect(score().notes).toHaveLength(2);
});

test('writes what was recorded when someone goes to another page', async () => {
  const { record, user, score, microphone } = await compose();
  await record([62, 64]);
  await user.click(screen.getByRole('link', { name: 'Practice' }));
  expect(microphone.track.stopped).toBe(true);
  expect(score().notes).toHaveLength(2);
});

test('starts and stops with R', async () => {
  const { user, hear, score } = await compose();
  await user.keyboard('r');
  await hear(tones([0], SOON + 4 * beat));
  await hear(tones([62, 64, 0], beat));
  await user.keyboard('r');
  expect(score().notes).toHaveLength(2);
});

test('plays what was sung with a volume of its own, and can hide it', async () => {
  const { user, record, press, song } = await compose();
  await record([62, 64, 66]);
  await press('Stop recording');
  expect(await screen.findByRole('button', { name: 'Sound, Voice + metronome' })).toBeInTheDocument();
  await press('Sound, Voice + metronome');
  await user.click(screen.getByRole('switch', { name: 'Show your voice' }));
  expect(screen.getByRole('slider', { name: 'Your voice volume' })).toHaveValue('60');
  await user.click(screen.getByRole('switch', { name: 'Your voice' }));
  expect(screen.queryByRole('slider', { name: 'Your voice volume' })).not.toBeInTheDocument();
  expect(song()!.settings).toMatchObject({ voice: false, voiceLine: false });
  await user.keyboard('{Escape}');
  await press('Delete the sound');
  expect(screen.getByRole('button', { name: 'Sound, Metronome only' })).toBeInTheDocument();
});

test('takes the voice along when a measure is added in the middle of it, and back with undo', async () => {
  const { user, record, press, song } = await compose();
  await record([62, 64, 66, 67, 69, 67]);
  await press('Stop recording');
  const BAR = 3840;
  const pieces = () => song()!.edits!.Beginner!.present!.pieces!.map((p) => [p.at / BAR, p.from / BAR, p.length / BAR]);
  expect(pieces()).toEqual([[0, 0, 2]]);
  act(() => screen.getByRole('application').focus());
  await user.keyboard('{ArrowRight}');
  await press('Add bar');
  expect(pieces()).toEqual([
    [0, 0, 1],
    [2, 1, 1],
  ]);
  await user.click(screen.getAllByRole('button', { name: 'Undo' })[0]);
  expect(pieces()).toEqual([[0, 0, 2]]);
});

test('records an ending at its own measure', async () => {
  const { user, record, press, written, song } = await compose();
  await record([62, 64, 66, 67, 69, 67, 66, 64]);
  await press('Stop recording');
  act(() => screen.getByRole('application').focus());
  for (let i = 0; i < 5; i++) await user.keyboard('{ArrowRight}');
  await user.keyboard('t');
  await record([74, 73]);
  await press('Stop recording');
  expect(written().slice(3)).toEqual([
    [3, 67],
    [4, 74],
    [5, 73],
  ]);
  const { pieces, endings } = song()!.edits!.Beginner!.present!;
  expect(pieces).toHaveLength(2);
  expect(endings!.list[0].kept!.pieces).toHaveLength(1);
  expect(song()!.takes).toHaveLength(2);
});

test('records an idea beside the page, and writes it again as it was sung', async () => {
  const { user, record, hear, press, written, song } = await compose();
  await record([62, 64]);
  await press('Stop recording');
  await user.click(screen.getByRole('radio', { name: 'Ideas' }));
  await press('Record an idea');
  expect(screen.getByText('Recording an idea')).toBeInTheDocument();
  await hear(tones([0], SOON + 4 * beat));
  await hear(tones([69, 71, 73, 0], beat));
  await press('Stop recording');
  expect(screen.getByText('Idea 1 is kept, with 3 notes.')).toBeInTheDocument();
  expect(written()).toHaveLength(2);
  const idea = () => song()!.edits!.Beginner!.present!.ideas![0];
  expect(idea().kept.score.notes.map((n) => n.midi)).toEqual([69, 71, 73]);
  expect(idea().kept.score.measures).toBe(1);
  expect(Object.keys(song()!.voices!)).toHaveLength(2);
  const before = song()!.edits!.Beginner!.past.length;
  await user.click(screen.getByRole('radio', { name: 'As sung' }));
  expect(idea().kept.score.notes).toHaveLength(3);
  expect(song()!.edits!.Beginner!.past).toHaveLength(before);
  await press('Delete the sound');
  expect(Object.keys(song()!.voices!)).toHaveLength(1);
});
