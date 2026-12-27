import type { Meta, StoryObj } from '@storybook/react-vite';
import { useEffect } from 'react';
import { useProjectStore } from '@/logic/project/projectStore';
import { IN_SONG, InSong } from '@/stories/InSong';
import { KeepPiece } from './KeepPiece';

export default { title: 'App/Pieces/KeepPiece', parameters: IN_SONG } satisfies Meta;

export const Asking: StoryObj = {
  render: () => (
    <InSong song={{ unkept: 'asking' }}>
      <KeepPiece />
    </InSong>
  ),
};

function Slower() {
  const { changeSettings } = useProjectStore();
  // biome-ignore lint/correctness/useExhaustiveDependencies: once, as a person would.
  useEffect(() => changeSettings({ speed: 0.8 }), []);
  return <KeepPiece />;
}

export const AddedByAChange: StoryObj = {
  render: () => (
    <InSong song={{ unkept: 'asking' }}>
      <Slower />
    </InSong>
  ),
};
