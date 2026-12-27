import { expect, test } from 'vitest';
import type { PracticeSettings, Project } from '@/logic/project/types';
import { sampleProject } from '@/test/projects';
import { kept, keptOnceChanged, pieceOfSong, songIdOf } from './unkept';

const opened = (song: Partial<Project> = {}) => sampleProject({ unkept: 'asking', ...song });
const set = (song: Project, settings: Partial<PracticeSettings>) => ({
  ...song,
  settings: { ...song.settings, ...settings },
});

test('a piece has the same address each time, which leads back to it', () => {
  expect(songIdOf('ode-to-joy')).toBe('piece-ode-to-joy');
  expect(pieceOfSong('piece-ode-to-joy')?.title).toBe('Ode to Joy');
  expect(pieceOfSong('ode-to-joy')).toBeUndefined();
  expect(pieceOfSong('piece-unknown')).toBeUndefined();
});

test.each<[string, (song: Project) => Project]>([
  ['the notes', (song) => ({ ...song, edits: {} })],
  ['a recording', (song) => ({ ...song, takes: [] })],
  ['the name', (song) => ({ ...song, title: 'Mine' })],
  ['the speed', (song) => set(song, { speed: 0.8 })],
  ['the speed of a movement', (song) => set(song, { speeds: { 1: 0.8 } })],
  ['the sound', (song) => set(song, { accompaniment: 'metronome' })],
  ['the finger numbers', (song) => set(song, { fingers: 'unusual' })],
])('is kept once %s changes, even after “Not now”', (_, change) => {
  for (const song of [opened(), opened({ unkept: 'declined' })])
    expect(keptOnceChanged(song, change(song))).not.toHaveProperty('unkept');
});

test.each<[string, Partial<PracticeSettings>]>([
  ['it plays', { position: 4, measure: 2, finished: true }],
  ['a panel is closed', { fingerboard: false }],
  ['the pencil marks are hidden', { pencil: false }],
])('isn’t kept because %s', (_, settings) => {
  const song = opened();
  expect(keptOnceChanged(song, set(song, settings))!.unkept).toBe('asking');
});

test('isn’t kept because it opens in the place of another song', () => {
  const next = opened({ id: 'piece-greensleeves', title: 'Greensleeves' });
  expect(keptOnceChanged(opened(), next)).toBe(next);
  expect(keptOnceChanged(undefined, next)).toBe(next);
});

test('once kept, it is a song like any other', () => {
  expect(kept(opened())).not.toHaveProperty('unkept');
});
