import type { Meta, StoryObj } from '@storybook/react-vite';
import { CodeOnGitHub } from './CodeOnGitHub';

const meta = { title: 'App/Credits/CodeOnGitHub', component: CodeOnGitHub } satisfies Meta<typeof CodeOnGitHub>;
export default meta;

export const Default: StoryObj<typeof meta> = {};
