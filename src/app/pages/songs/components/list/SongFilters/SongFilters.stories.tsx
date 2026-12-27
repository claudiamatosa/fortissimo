import type { Meta, StoryObj } from '@storybook/react-vite';
import { ALL } from '@/app/pages/songs/arrangeSongs';
import { ProjectContext, type ProjectStore } from '@/logic/project/projectStore';
import { savedSongs } from '@/test/songs';
import { SongFilters } from './SongFilters';

export default { title: 'App/Pages/Songs/List/SongFilters', parameters: { width: 420 } } satisfies Meta;

export const Default: StoryObj = {
  render: () => (
    <ProjectContext value={{} as ProjectStore}>
      <div style={{ display: 'grid', justifyItems: 'end', height: 300, background: 'var(--surface-bar)' }}>
        <SongFilters songs={savedSongs()} view={ALL} onChange={() => {}} />
      </div>
    </ProjectContext>
  ),
};
