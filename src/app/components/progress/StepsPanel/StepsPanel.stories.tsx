import type { Meta, StoryObj } from '@storybook/react-vite';
import { StepsPanel } from './StepsPanel';

export default { title: 'App/Progress/StepsPanel', parameters: { width: 340 } } satisfies Meta;

export const Recording: StoryObj = {
  render: () => <StepsPanel step="separate" fraction={0.4} seconds={198} details="northbound.mp3 · 3:18" />,
};
export const SheetMusic: StoryObj = {
  render: () => <StepsPanel step="pages" fraction={0.4} pages={3} details="minuet-in-g.pdf · 3 pages" />,
};
export const OnAServer: StoryObj = {
  render: () => (
    <StepsPanel step="tools" server sending={{ done: 4e6, total: 8e6 }} seconds={198} details="northbound.mp3 · 3:18" />
  ),
};
export const Stopped: StoryObj = { render: () => <StepsPanel step="notes" stopped /> };
