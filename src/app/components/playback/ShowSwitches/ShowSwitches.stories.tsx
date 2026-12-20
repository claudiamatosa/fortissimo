import type { Meta, StoryObj } from '@storybook/react-vite';
import { IN_SONG, InSong } from '@/stories/InSong';
import { ShowSwitches } from './ShowSwitches';

export default { title: 'App/Playback/ShowSwitches', parameters: { ...IN_SONG, width: 274 } } satisfies Meta;

/** As in Practice, where Music as text is offered too. */
export const InPractice: StoryObj = {
  render: () => (
    <InSong>
      <ShowSwitches follow onFollow={() => {}} musicText />
    </InSong>
  ),
};

/** As in the editor, with only what is shown on the music. */
export const InEditor: StoryObj = {
  render: () => (
    <InSong>
      <ShowSwitches />
    </InSong>
  ),
};
