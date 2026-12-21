import type { Meta, StoryObj } from '@storybook/react-vite';
import { Dialog } from './Dialog';

const meta = {
  title: 'Design system/Feedback/Dialog',
  component: Dialog,
  args: {
    title: 'Delete Northbound?',
    children: 'This deletes the song, the scores and your changes from this app. You can’t undo this.',
    confirm: 'Delete song',
    cancel: 'Keep song',
    onConfirm: () => {},
    onCancel: () => {},
  },
} satisfies Meta<typeof Dialog>;
export default meta;

export const Default: StoryObj<typeof meta> = {};
export const OnlyShowing: StoryObj<typeof meta> = {
  args: { title: 'All shortcuts', children: undefined, close: 'Close', details: <p>Space plays and pauses.</p> },
};
