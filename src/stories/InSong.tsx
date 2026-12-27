import type { ReactNode } from 'react';
import { Route, Routes } from 'react-router';
import { ProjectProvider } from '@/app/providers/ProjectProvider/ProjectProvider';
import { RequireProject } from '@/app/routing/RequireProject/RequireProject';
import type { Engine } from '@/logic/engine/types';
import type { Library } from '@/logic/project/library';
import type { Project } from '@/logic/project/types';
import type { SheetReader } from '@/logic/sheet/types';
import { sampleProject } from '@/test/projects';

/** Where stories inside a song take place. */
export const IN_SONG = { path: '/songs/winter/edit' };

/** A song that is open and works as in the app, but is kept nowhere. The story needs IN_SONG in its parameters. */
export function InSong({ song, children }: { song?: Partial<Project>; children: ReactNode }) {
  const library: Library = {
    list: async () => [],
    open: async () => sampleProject(song),
    save: async () => {},
    edit: async () => {},
    copied: async () => {},
    remove: async () => {},
    sounds: async () => undefined,
    voices: async () => ({}),
    shrink: async () => false,
  };
  return (
    <ProjectProvider engine={{} as Engine} reader={{} as SheetReader} library={library}>
      <Routes>
        <Route element={<RequireProject />}>
          <Route path="/songs/:id/*" element={children} />
        </Route>
        <Route path="*" element={<p>This link leaves the story.</p>} />
      </Routes>
    </ProjectProvider>
  );
}
