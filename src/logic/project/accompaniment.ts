import type { Accompaniment, Project } from './types';

const ACCOMPANIMENTS: Accompaniment[] = [
  'none',
  'original',
  'original-metronome',
  'backing',
  'backing-metronome',
  'metronome',
];

/** What can be played along with a song: sheet music has no original, and no backing without a piano part. */
export const accompanimentsOf = ({ original, backing }: Pick<Project, 'original' | 'backing'>) =>
  ACCOMPANIMENTS.filter(
    (value) => (!value.startsWith('original') || original) && (!value.startsWith('backing') || backing),
  );

/** The song with the metronome chosen, when it asks for an accompaniment it does not have. */
export const withOwnAccompaniment = (project: Project): Project =>
  accompanimentsOf(project).includes(project.settings.accompaniment)
    ? project
    : { ...project, settings: { ...project.settings, accompaniment: 'metronome' } };

/** What plays with the violin, apart from the metronome. */
export type Recording = 'none' | 'original' | 'backing';

export const recordingIn = (accompaniment: Accompaniment): Recording =>
  accompaniment.startsWith('original') ? 'original' : accompaniment.startsWith('backing') ? 'backing' : 'none';

export const hasMetronome = (accompaniment: Accompaniment) => accompaniment.endsWith('metronome');

export const accompanimentFor = (recording: Recording, metronome: boolean): Accompaniment =>
  recording === 'none' ? (metronome ? 'metronome' : 'none') : metronome ? `${recording}-metronome` : recording;
