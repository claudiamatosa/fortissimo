import type { Meta, StoryObj } from '@storybook/react-vite';
import { ShortcutsBar } from './ShortcutsBar';

export default { title: 'App/Navigation/ShortcutsBar', parameters: { width: 900 } } satisfies Meta;

export const Default: StoryObj = {
  render: () => (
    <ShortcutsBar
      shortcuts={[
        { keys: '/', does: 'find a song' },
        { keys: 'A', does: 'add a piece' },
      ]}
    >
      Saved in this browser · No file yet
    </ShortcutsBar>
  ),
};
