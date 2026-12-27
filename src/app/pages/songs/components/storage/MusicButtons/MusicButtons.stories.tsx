import type { Meta, StoryObj } from '@storybook/react-vite';
import { ProjectContext, type ProjectStore } from '@/logic/project/projectStore';
import { savedSongs } from '@/test/songs';
import { MusicButtons } from './MusicButtons';

export default { title: 'Pages/Songs/Storage/MusicButtons', parameters: { width: 520 } } satisfies Meta;

export const Default: StoryObj = {
  render: () => (
    <ProjectContext
      value={{ saveMusic: async () => {}, openFile: async () => {} } as Partial<ProjectStore> as ProjectStore}
    >
      <div
        style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', padding: 16, background: 'var(--surface-bar)' }}
      >
        <MusicButtons songs={savedSongs()} />
      </div>
    </ProjectContext>
  ),
};
