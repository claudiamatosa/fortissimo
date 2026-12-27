import type { Meta, StoryObj } from '@storybook/react-vite';

import { ProjectContext, type ProjectStore } from '@/logic/project/projectStore';
import { savedSongs } from '@/test/songs';
import { Settings } from './Settings';

export default { title: 'App/Settings/Settings', parameters: { width: 560 } } satisfies Meta;

const store = { songs: savedSongs(), saving: 'saved', readSongs: async () => {} } as unknown as ProjectStore;

export const Default: StoryObj = {
  render: () => (
    <ProjectContext value={store}>
      <div
        style={{
          display: 'grid',
          justifyItems: 'end',
          alignContent: 'end',
          height: 400,
          padding: '0 24px',
          background: 'var(--surface-shortcuts)',
          color: 'var(--text-on-dark-secondary)',
        }}
      >
        <Settings />
      </div>
    </ProjectContext>
  ),
};
