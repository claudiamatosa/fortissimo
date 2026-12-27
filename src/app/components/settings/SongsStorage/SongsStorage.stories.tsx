import type { Meta, StoryObj } from '@storybook/react-vite';

import { ProjectContext, type ProjectStore } from '@/logic/project/projectStore';
import { savedSongs } from '@/test/songs';
import { SongsStorage } from './SongsStorage';

export default { title: 'App/Settings/SongsStorage', parameters: { width: 560 } } satisfies Meta;

const store = { songs: savedSongs(), saving: 'saved', readSongs: async () => {} } as unknown as ProjectStore;

export const Default: StoryObj = {
  render: () => (
    <ProjectContext value={store}>
      <SongsStorage />
    </ProjectContext>
  ),
};
