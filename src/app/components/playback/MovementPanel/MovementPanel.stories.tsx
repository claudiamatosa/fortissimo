import type { Meta, StoryObj } from '@storybook/react-vite';
import { IN_SONG, InSong } from '@/stories/InSong';
import { MovementPanel } from './MovementPanel';

export default { title: 'App/Playback/MovementPanel', parameters: { ...IN_SONG, width: 260 } } satisfies Meta;

const movements = {
  parts: [
    { measure: 0, label: 'I. Allegro moderato' },
    { measure: 8, label: 'II. Andante' },
  ],
  current: 0,
  go: () => {},
  next: () => {},
  previous: () => {},
};

export const Default: StoryObj = {
  render: () => (
    <InSong>
      <MovementPanel movements={movements} />
    </InSong>
  ),
};
