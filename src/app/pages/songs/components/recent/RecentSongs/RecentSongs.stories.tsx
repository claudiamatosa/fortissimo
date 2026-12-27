import type { Meta, StoryObj } from '@storybook/react-vite';

import { ProjectContext, type ProjectStore } from '@/logic/project/projectStore';
import { savedSongs } from '@/test/songs';
import { RecentSongs } from './RecentSongs';

export default { title: 'App/Pages/Songs/Recent/RecentSongs', parameters: { width: 1440 } } satisfies Meta;

export const Default: StoryObj = {
  render: () => (
    <ProjectContext value={{} as ProjectStore}>
      <div style={{ background: 'var(--background-app)' }}>
        <RecentSongs songs={savedSongs()} />
      </div>
    </ProjectContext>
  ),
};
