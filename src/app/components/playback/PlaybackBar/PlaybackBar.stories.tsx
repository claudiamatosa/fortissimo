import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { PlaybackBar } from './PlaybackBar';

export default { title: 'App/Playback/PlaybackBar', parameters: { width: 1200 } } satisfies Meta;

function Demo({ small }: { small?: boolean }) {
  const [playing, setPlaying] = useState(false);
  const [position, seek] = useState(46);
  const playback = {
    playing,
    position,
    duration: 198,
    pace: [{ from: 0, speed: 1 }],
    toggle: () => setPlaying(!playing),
    seek,
  };
  return <PlaybackBar playback={playback} place="Bar 19 of 79 · Beat 3" small={small} />;
}

export const Default: StoryObj = { render: () => <Demo /> };
export const OnTheFullScreen: StoryObj = { render: () => <Demo small /> };
