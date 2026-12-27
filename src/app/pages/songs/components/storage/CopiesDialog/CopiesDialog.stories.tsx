import type { Meta, StoryObj } from '@storybook/react-vite';
import { ProjectContext, type ProjectStore } from '@/logic/project/projectStore';
import { savedSongs } from '@/test/songs';
import { CopiesDialog } from './CopiesDialog';

export default { title: 'Pages/Songs/Storage/CopiesDialog' } satisfies Meta;

export const Default: StoryObj = {
  render: () => (
    <ProjectContext value={{ saveMusic: async () => {} } as Partial<ProjectStore> as ProjectStore}>
      <CopiesDialog
        songs={savedSongs().map((song, i) => (i ? song : { ...song, copy: { at: Date.now() } }))}
        ticked={savedSongs()
          .slice(1)
          .map(({ id }) => id)}
        onClose={() => {}}
      />
    </ProjectContext>
  ),
};

/** While the file is made: the second of the pieces is being packed, and it never ends here. */
export const Saving: StoryObj = {
  render: () => (
    <ProjectContext
      value={
        {
          saveMusic: (_ids, onPiece) => {
            onPiece(1, 'Northbound');
            return new Promise<void>(() => {});
          },
        } as Partial<ProjectStore> as ProjectStore
      }
    >
      <CopiesDialog songs={savedSongs()} ticked={savedSongs().map(({ id }) => id)} onClose={() => {}} />
    </ProjectContext>
  ),
  play: async ({ canvasElement }) => {
    canvasElement.ownerDocument.querySelector<HTMLButtonElement>('dialog button:last-of-type')?.click();
  },
};
