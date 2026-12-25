import type { Meta, StoryObj } from '@storybook/react-vite';
import { DropZone } from './DropZone';

export default { title: 'Pages/Import/Upload/DropZone', parameters: { width: 900 } } satisfies Meta;

const props = { accept: '.mp3', onFiles: () => {}, onSaved: () => {} };
export const Default: StoryObj = { render: () => <DropZone {...props} /> };
export const DragOver: StoryObj = { render: () => <DropZone {...props} initialState="drag-over" /> };
export const WrongFile: StoryObj = { render: () => <DropZone {...props} initialState="wrong-file" /> };

/** With the pieces to choose from under it. */
export const Compact: StoryObj = { render: () => <DropZone {...props} compact /> };
