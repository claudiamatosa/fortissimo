import type { Meta, StoryObj } from '@storybook/react-vite';
import { ALL } from '@/app/pages/songs/arrangeSongs';
import { ProjectContext, type ProjectStore } from '@/logic/project/projectStore';
import { savedSongs } from '@/test/songs';
import { SongTable } from './SongTable';

export default { title: 'App/Pages/Songs/List/SongTable', parameters: { width: 1200 } } satisfies Meta;

export const Default: StoryObj = {
  render: () => (
    <ProjectContext value={{} as ProjectStore}>
      <SongTable songs={savedSongs()} sort={ALL.sort} onSort={() => {}} />
    </ProjectContext>
  ),
};
