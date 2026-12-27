import type { Meta, StoryObj } from '@storybook/react-vite';
import type { Accompaniment, PracticeSettings } from '@/logic/project/types';
import { IN_SONG, InSong } from '@/stories/InSong';
import { SoundControls } from './SoundControls';

export default { title: 'App/Playback/SoundControls', parameters: { ...IN_SONG, width: 274 } } satisfies Meta;

const withSounds = (accompaniment: Accompaniment, settings: Partial<PracticeSettings> = {}): StoryObj => ({
  render: () => (
    <InSong song={{ settings: { difficulty: 'Beginner', accompaniment, position: 0, ...settings } }}>
      <SoundControls />
    </InSong>
  ),
});

export const Violin = withSounds('none');
export const ViolinAndRecording = withSounds('backing');
export const ViolinAndMetronome = withSounds('metronome');
export const All = withSounds('backing-metronome');
export const Changed = withSounds('original', { volumes: { violin: 60, recording: 25 }, tone: -3 });
