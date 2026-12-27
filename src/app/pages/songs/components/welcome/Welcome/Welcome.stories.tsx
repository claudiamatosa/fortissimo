import type { Meta, StoryObj } from '@storybook/react-vite';

import { ProjectContext, type ProjectStore } from '@/logic/project/projectStore';

import { Welcome } from './Welcome';

export default { title: 'App/Pages/Songs/Welcome/Welcome', parameters: { width: 1200 } } satisfies Meta;

export const Default: StoryObj = {
  render: () => (
    <ProjectContext value={{ dismissPieceProblem: () => {} } as Partial<ProjectStore> as ProjectStore}>
      <div style={{ background: 'var(--background-app)' }}>
        <Welcome onCompose={() => {}} />
      </div>
    </ProjectContext>
  ),
};

/** On a phone, where music can't be written. */
export const WithoutComposing: StoryObj = {
  parameters: { width: 390 },
  render: () => (
    <ProjectContext value={{ dismissPieceProblem: () => {} } as Partial<ProjectStore> as ProjectStore}>
      <div style={{ background: 'var(--background-app)' }}>
        <Welcome />
      </div>
    </ProjectContext>
  ),
};
