import { placesFor } from '@claudiamatosa/fortissimo-core/score/strings';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { IN_SONG, InSong } from '@/stories/InSong';
import { WithEditor } from '@/stories/WithEditor';
import { StringChoice } from './StringChoice';

export default { title: 'App/Editor/StringChoice', parameters: { ...IN_SONG, width: 260 } } satisfies Meta;

export const Default: StoryObj = {
  render: () => (
    <InSong>
      <WithEditor selected={960}>
        {(editor) =>
          editor.note && (
            <div style={{ padding: 14, background: 'var(--surface-panel)', color: 'var(--text-on-dark)' }}>
              <StringChoice editor={editor} note={editor.note} played={placesFor(editor.note, 0)[0]} />
            </div>
          )
        }
      </WithEditor>
    </InSong>
  ),
};
