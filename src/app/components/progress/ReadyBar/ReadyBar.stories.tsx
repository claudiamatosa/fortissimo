import type { Meta, StoryObj } from '@storybook/react-vite';
import { ProjectContext, type ProjectStore } from '@/logic/project/projectStore';
import { ReadyBar } from './ReadyBar';

export default { title: 'App/Progress/ReadyBar', parameters: { width: 1200 } } satisfies Meta;

export const Default: StoryObj = {
  render: () => (
    <ProjectContext value={{ practise: () => {}, leaveNaming: () => {} } as unknown as ProjectStore}>
      <ReadyBar details="northbound.mp3 · 3:18" />
    </ProjectContext>
  ),
};
