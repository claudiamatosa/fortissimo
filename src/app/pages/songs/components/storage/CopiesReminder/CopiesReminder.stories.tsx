import type { Meta, StoryObj } from '@storybook/react-vite';
import { ProjectContext, type ProjectStore } from '@/logic/project/projectStore';
import { savedSongs } from '@/test/songs';
import { CopiesReminder } from './CopiesReminder';

export default { title: 'Pages/Songs/Storage/CopiesReminder', parameters: { width: 1000 } } satisfies Meta;

export const Default: StoryObj = {
  render: () => (
    <ProjectContext value={{ saveMusic: async () => {} } as Partial<ProjectStore> as ProjectStore}>
      <CopiesReminder songs={savedSongs().map((song) => ({ ...song, addedAt: 0 }))} />
    </ProjectContext>
  ),
};
