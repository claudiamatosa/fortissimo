import type { Meta, StoryObj } from '@storybook/react-vite';
import { savedSongs } from '@/test/songs';
import { InstallSuggestion } from './InstallSuggestion';

export default { title: 'Pages/Songs/Storage/InstallSuggestion', parameters: { width: 1000 } } satisfies Meta;

const songs = savedSongs().map((song) => ({ ...song, copy: { at: Date.now() } }));

export const Prompt: StoryObj = { render: () => <InstallSuggestion songs={songs} state="prompt" /> };
export const IOS: StoryObj = { render: () => <InstallSuggestion songs={songs} state="ios" /> };
