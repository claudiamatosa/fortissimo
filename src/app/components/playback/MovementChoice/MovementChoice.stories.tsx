import type { Meta, StoryObj } from '@storybook/react-vite';
import { IN_SONG, InSong } from '@/stories/InSong';
import { MovementChoice } from './MovementChoice';

export default { title: 'App/Playback/MovementChoice', parameters: { ...IN_SONG, width: 300 } } satisfies Meta;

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
      <MovementChoice movements={movements} onChoose={() => {}} />
    </InSong>
  ),
};
