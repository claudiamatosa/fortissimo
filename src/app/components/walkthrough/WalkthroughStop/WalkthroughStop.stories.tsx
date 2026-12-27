import type { Meta, StoryObj } from '@storybook/react-vite';
import { ProjectContext, type ProjectStore } from '@/logic/project/projectStore';
import { WalkthroughStop } from './WalkthroughStop';

const meta = {
  title: 'App/Walkthrough/WalkthroughStop',
  component: WalkthroughStop,
  args: { place: { at: 0, name: 'student' }, onMove: () => {} },
  decorators: [
    (Story) => (
      <ProjectContext value={{ songs: [] } as Partial<ProjectStore> as ProjectStore}>
        <Story />
      </ProjectContext>
    ),
  ],
} satisfies Meta<typeof WalkthroughStop>;
export default meta;

/** With a part of the page for the card to point at, as the playback bar is in Practice. */
export const AtAStop: StoryObj<typeof meta> = {
  render: (args) => (
    <>
      <div data-walkthrough="playback" style={{ position: 'fixed', inset: 'auto 0 0', height: 120 }} />
      <WalkthroughStop {...args} />
    </>
  ),
};
export const BeforeTheFirstStop: StoryObj<typeof meta> = { args: { place: { at: 'start', name: 'teacher' } } };
export const AfterTheLastStop: StoryObj<typeof meta> = { args: { place: { at: 'end', name: 'composer' } } };
export const ChoosingAWalkthrough: StoryObj<typeof meta> = { args: { place: { at: 'choice' } } };
