import type { Meta, StoryObj } from '@storybook/react-vite';
import { InstallStepsDialog } from './InstallStepsDialog';

export default { title: 'Pages/Songs/Storage/InstallStepsDialog' } satisfies Meta;

export const IOS: StoryObj = { render: () => <InstallStepsDialog device="ios" onClose={() => {}} /> };
export const Mac: StoryObj = { render: () => <InstallStepsDialog device="mac" onClose={() => {}} /> };
