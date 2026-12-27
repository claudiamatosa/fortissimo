import type { Meta, StoryObj } from '@storybook/react-vite';
import { ProjectContext, type ProjectStore } from '@/logic/project/projectStore';
import { SaveProblem } from './SaveProblem';

export default { title: 'App/Saving/SaveProblem' } satisfies Meta;

const show = (saving: ProjectStore['saving']) => (
  <ProjectContext value={{ saving, saveFile: () => {} } as ProjectStore}>
    <SaveProblem />
  </ProjectContext>
);

export const NoSpace: StoryObj = { render: () => show('no-space') };
export const Blocked: StoryObj = { render: () => show('blocked') };
