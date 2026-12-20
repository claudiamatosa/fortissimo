import type { Meta, StoryObj } from '@storybook/react-vite';
import { useOpenProject } from '@/core/project/projectStore';
import { musicBars } from '@/core/score/musicBars';
import { IN_SONG, InSong } from '@/stories/InSong';
import { MusicBar } from './MusicBar';

export default { title: 'Practice/Score/MusicBar', parameters: { ...IN_SONG, width: 760 } } satisfies Meta;

function FirstBar({ position }: { position?: number }) {
  const { score } = useOpenProject();
  const [bar] = musicBars(score, [1]);
  return <MusicBar bar={bar!} position={position} named={false} onChoose={() => {}} />;
}

export const Default: StoryObj = {
  render: () => (
    <InSong>
      <FirstBar />
    </InSong>
  ),
};

/** With the second note sounding. */
export const Sounding: StoryObj = {
  render: () => (
    <InSong>
      <FirstBar position={960} />
    </InSong>
  ),
};
