import { createHashRouter, Navigate } from 'react-router';
import { CrashPage } from '@/app/components/layout/CrashPage/CrashPage';
import { ComposePage } from '@/app/pages/compose/ComposePage';
import { DetailsPage } from '@/app/pages/details/DetailsPage';
import { EditPage } from '@/app/pages/edit/EditPage';
import { ImportPage } from '@/app/pages/import/ImportPage';
import { PracticePage } from '@/app/pages/practice/PracticePage';
import { ProcessingPage } from '@/app/pages/processing/ProcessingPage';
import { SongsPage } from '@/app/pages/songs/SongsPage';
import { Root } from '@/app/Root';
import { PATHS } from '@/app/routing/paths';
import { RequireProject } from '@/app/routing/RequireProject/RequireProject';
import type { Engine } from '@/logic/engine/types';
import type { Library } from '@/logic/project/library';
import type { SheetReader } from '@/logic/sheet/types';

/** Hash addresses, because GitHub Pages cannot send every path to the app. */
export const createRouter = (engine: Engine, library: Library, reader: SheetReader) =>
  createHashRouter([
    {
      element: <Root engine={engine} reader={reader} library={library} />,
      errorElement: <CrashPage />,
      children: [
        { path: PATHS.import, element: <ImportPage /> },
        { path: PATHS.processing, element: <ProcessingPage /> },
        { path: PATHS.details, element: <DetailsPage /> },
        { path: PATHS.songs, element: <SongsPage /> },
        {
          element: <RequireProject />,
          children: [
            { path: PATHS.edit, element: <EditPage /> },
            { path: PATHS.compose, element: <ComposePage /> },
            { path: PATHS.practice, element: <PracticePage /> },
          ],
        },
        // Where new songs opened once, which may still be in someone's history.
        { path: '/songs/:id/ready', element: <Navigate to="../practice" relative="path" replace /> },
        { path: '*', element: <Navigate to={PATHS.songs} replace /> },
      ],
    },
  ]);
