import type { Meta, StoryObj } from '@storybook/react-vite';
import { WalkthroughButton } from '@/app/components/walkthrough/WalkthroughButton/WalkthroughButton';
import { ProjectContext, type ProjectStore } from '@/logic/project/projectStore';
import { WalkthroughGuide } from './WalkthroughGuide';

const meta = {
  title: 'App/Walkthrough/WalkthroughGuide',
  component: WalkthroughGuide,
  args: { children: <WalkthroughButton /> },
  decorators: [
    (Story) => (
      <ProjectContext value={{ songs: [] } as Partial<ProjectStore> as ProjectStore}>
        <Story />
      </ProjectContext>
    ),
  ],
} satisfies Meta<typeof WalkthroughGuide>;
export default meta;

export const Default: StoryObj<typeof meta> = {};
