import type { Meta, StoryObj } from '@storybook/react-vite';
import { InstallApp } from './InstallApp';

export default { title: 'App/Settings/InstallApp', parameters: { width: 500 } } satisfies Meta;

export const Prompt: StoryObj = { render: () => <InstallApp state="prompt" /> };
export const IOS: StoryObj = { render: () => <InstallApp state="ios" /> };
export const Mac: StoryObj = { render: () => <InstallApp state="mac" /> };
export const Installed: StoryObj = { render: () => <InstallApp state="installed" /> };
