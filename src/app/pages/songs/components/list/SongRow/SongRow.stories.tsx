import type { Meta, StoryObj } from '@storybook/react-vite';
import { ProjectContext, type ProjectStore } from '@/logic/project/projectStore';
import { savedSong } from '@/test/songs';
import { SongRow } from './SongRow';

export default { title: 'App/Pages/Songs/List/SongRow', parameters: { width: 1200 } } satisfies Meta;

export const Default: StoryObj = {
  render: () => (
    <ProjectContext value={{} as ProjectStore}>
      <table style={{ width: '100%', borderSpacing: 0 }}>
        <tbody>
          <SongRow song={savedSong()} />
        </tbody>
      </table>
    </ProjectContext>
  ),
};
