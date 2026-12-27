import { remove } from '@claudiamatosa/fortissimo-core/score/edit';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { record } from '@/logic/project/history';
import { IN_SONG, InSong } from '@/stories/InSong';
import { sampleOpen } from '@/test/projects';
import { CopyReminder } from './CopyReminder';

export default { title: 'App/Saving/CopyReminder', parameters: IN_SONG } satisfies Meta;

const { score } = sampleOpen();

export const Default: StoryObj = {
  render: () => (
    <InSong song={{ edits: { Beginner: record(undefined, remove(score, score.notes[0]).score) } }}>
      <CopyReminder />
    </InSong>
  ),
};
