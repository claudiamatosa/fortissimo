import type { Meta, StoryObj } from '@storybook/react-vite';

import { ProjectContext, type ProjectStore } from '@/logic/project/projectStore';
import { savedSong } from '@/test/songs';
import { SongMenu } from './SongMenu';

export default { title: 'App/Pages/Songs/List/SongMenu', parameters: { width: 420 } } satisfies Meta;

export const Default: StoryObj = {
  render: () => (
    <ProjectContext value={{} as ProjectStore}>
      <div style={{ display: 'grid', justifyItems: 'end', height: 300 }}>
        <SongMenu song={savedSong()} onEdit={() => {}} />
      </div>
    </ProjectContext>
  ),
};
