import type { Meta, StoryObj } from '@storybook/react-vite';
import type { Project } from '@/logic/project/types';
import { IN_SONG, InSong } from '@/stories/InSong';
import { SaveStatus } from './SaveStatus';

export default { title: 'App/Saving/SaveStatus', parameters: IN_SONG } satisfies Meta;

const show = (song?: Partial<Project>): StoryObj => ({
  render: () => (
    <div style={{ padding: 12, background: 'var(--surface-dark-control)', color: 'var(--text-on-dark-secondary)' }}>
      <InSong song={song}>
        <SaveStatus />
      </InSong>
    </div>
  ),
});

export const NoCopy = show();
export const Copied = show({ copy: { at: Date.now() } });
export const ChangedSince = show({ copy: { at: 0, changed: true } });
export const NotKept = show({ unkept: 'declined' });
