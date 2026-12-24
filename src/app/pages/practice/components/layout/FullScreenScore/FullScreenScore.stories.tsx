import type { Meta, StoryObj } from '@storybook/react-vite';
import { PlaybackBar } from '@/app/components/playback/PlaybackBar/PlaybackBar';
import { ScoreReader } from '@/app/pages/practice/components/score/ScoreReader/ScoreReader';
import { IN_SONG, InSong } from '@/stories/InSong';
import { FullScreenScore } from './FullScreenScore';

export default {
  title: 'Pages/Practice/Layout/FullScreenScore',
  parameters: { ...IN_SONG, width: 1280, layout: 'fullscreen' },
} satisfies Meta;

const playback = { playing: false, position: 0, duration: 16, pace: [{ from: 0, speed: 1 }] };
const nothing = () => {};

export const Default: StoryObj = {
  render: () => (
    <InSong>
      <FullScreenScore
        onClose={nothing}
        bar={
          <PlaybackBar small playback={{ ...playback, toggle: nothing, seek: nothing }} place="Bar 1 of 8 · Beat 1" />
        }
      >
        <ScoreReader position={0} full />
      </FullScreenScore>
    </InSong>
  ),
};
