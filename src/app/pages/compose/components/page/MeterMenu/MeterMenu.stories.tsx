import type { Meta, StoryObj } from '@storybook/react-vite';
import { EMPTY_SCORE } from '@/logic/project/newSong';
import { IN_SONG, InSong } from '@/stories/InSong';
import { MeterMenu } from './MeterMenu';

export default { title: 'App/Pages/Compose/Page/MeterMenu', parameters: { ...IN_SONG, width: 260 } } satisfies Meta;

export const Default: StoryObj = {
  render: () => (
    <InSong song={{ written: true, melody: [], sheet: EMPTY_SCORE }}>
      <MeterMenu />
    </InSong>
  ),
};
