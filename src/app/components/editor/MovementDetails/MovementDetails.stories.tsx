import type { Meta, StoryObj } from '@storybook/react-vite';
import { IN_SONG, InSong } from '@/stories/InSong';
import { WithEditor } from '@/stories/WithEditor';
import { MovementDetails } from './MovementDetails';

export default { title: 'App/Editor/MovementDetails', parameters: { ...IN_SONG, width: 300 } } satisfies Meta;

const inPanel = (selected: number, begin?: Parameters<typeof WithEditor>[0]['begin']) => (
  <InSong>
    <WithEditor selected={selected} begin={begin}>
      {(editor) => (
        <div style={{ padding: 14, background: 'var(--surface-panel)', color: 'var(--text-on-dark)' }}>
          <MovementDetails editor={editor} />
        </div>
      )}
    </WithEditor>
  </InSong>
);

export const Start: StoryObj = { render: () => inPanel(0) };

export const Name: StoryObj = { render: () => inPanel(0, (editor) => editor.startMovement()) };
