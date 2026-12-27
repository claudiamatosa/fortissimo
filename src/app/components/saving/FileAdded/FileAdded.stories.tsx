import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ReactNode } from 'react';
import { ProjectContext, useProjectStore } from '@/logic/project/projectStore';
import { IN_SONG, InSong } from '@/stories/InSong';
import { FileAdded } from './FileAdded';

export default { title: 'App/Saving/FileAdded', parameters: IN_SONG } satisfies Meta;

/** As if the open song had just come from a file. */
function Opened({ linked, children }: { linked: boolean; children: ReactNode }) {
  const store = useProjectStore();
  const opened = { id: store.open?.project.id ?? '', linked };
  return <ProjectContext value={{ ...store, opened }}>{children}</ProjectContext>;
}

const show = (linked: boolean): StoryObj => ({
  render: () => (
    <InSong>
      <Opened linked={linked}>
        <FileAdded />
      </Opened>
    </InSong>
  ),
});

/** In Chrome and Edge, where "Save file" writes over the file that was opened. */
export const Linked = show(true);
/** Everywhere else, where each save makes a new file. */
export const Unlinked = show(false);
