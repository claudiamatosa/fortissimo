import { Outlet } from 'react-router';
import { WalkthroughGuide } from '@/app/components/walkthrough/WalkthroughGuide/WalkthroughGuide';
import { ProjectProvider } from '@/app/providers/ProjectProvider/ProjectProvider';
import { PageEffects } from '@/app/routing/PageEffects/PageEffects';
import type { Engine } from '@/logic/engine/types';
import type { Library } from '@/logic/project/library';
import type { SheetReader } from '@/logic/sheet/types';

export function Root({ engine, reader, library }: { engine: Engine; reader: SheetReader; library: Library }) {
  return (
    <ProjectProvider engine={engine} reader={reader} library={library}>
      <WalkthroughGuide>
        <PageEffects />
        <Outlet />
      </WalkthroughGuide>
    </ProjectProvider>
  );
}
