import type { Meta, StoryObj } from '@storybook/react-vite';
import { IN_SONG, InSong } from '@/stories/InSong';
import { MusicText } from './MusicText';

export default { title: 'Practice/Score/MusicText', parameters: { ...IN_SONG, width: 760 } } satisfies Meta;

export const Default: StoryObj = {
  render: () => (
    <InSong>
      <MusicText position={-1} playing={false} follow onChoose={() => {}} />
    </InSong>
  ),
};

/** Playing, with the second note sounding. */
export const Playing: StoryObj = {
  render: () => (
    <InSong>
      <MusicText position={960} playing follow onChoose={() => {}} />
    </InSong>
  ),
};
