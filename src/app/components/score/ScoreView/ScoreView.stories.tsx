import { toMusicXml } from '@claudiamatosa/fortissimo-core/score/musicxml';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { ScoreSheet } from '@/app/components/score/ScoreSheet/ScoreSheet';
import { ScoreView } from './ScoreView';

export default { title: 'App/Score/ScoreView' } satisfies Meta;

const musicXml = toMusicXml(
  {
    notes: [67, 69, 71, 72, 74, 72, 71, 69].map((midi, i) => ({ start: i * 960, length: 960, midi })),
    key: { tonic: 7, minor: false, fifths: 1, scale: [] },
    meters: [{ measure: 0, beats: 4, beatType: 4 }],
    bpm: 96,
    measures: 2,
  },
  'Example',
  'Violin',
);

export const FollowingANote: StoryObj = {
  render: () => (
    <ScoreSheet label="Score" title="Example">
      <ScoreView musicXml={musicXml} label="Example score" position={9 * 240} />
    </ScoreSheet>
  ),
};
