import type { Meta, StoryObj } from '@storybook/react-vite';
import { InstallSteps } from './InstallSteps';

export default { title: 'App/Settings/InstallSteps', parameters: { width: 444 } } satisfies Meta;

export const IOS: StoryObj = { render: () => <InstallSteps device="ios" /> };
export const Mac: StoryObj = { render: () => <InstallSteps device="mac" /> };
