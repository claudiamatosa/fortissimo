import type { Meta, StoryObj } from '@storybook/react-vite';
import { ProjectContext, type ProjectStore } from '@/logic/project/projectStore';
import { PieceProblem } from './PieceProblem';

export default { title: 'App/Pieces/PieceProblem', parameters: { width: 1200 } } satisfies Meta;

export const Default: StoryObj = {
  render: () => (
    <ProjectContext
      value={
        {
          pieceProblem: 'ode-to-joy',
          choosePiece: async () => {},
          dismissPieceProblem: () => {},
        } as Partial<ProjectStore> as ProjectStore
      }
    >
      <PieceProblem />
    </ProjectContext>
  ),
};
