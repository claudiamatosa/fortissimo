import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router';
import { vi } from 'vitest';
import english from '@/i18n/en.json';
import { I18nProvider } from '@/i18n/I18nProvider';
import { ProjectContext, type ProjectStore } from '@/logic/project/projectStore';

/** Renders part of a page with English text, a route and a project store that only records what it is asked. */
export function renderInApp(ui: ReactNode, { path = '/', ...state }: { path?: string } & Partial<ProjectStore> = {}) {
  const store = {
    saving: 'saved' as const,
    process: vi.fn<ProjectStore['process']>(),
    readAnyway: vi.fn<ProjectStore['readAnyway']>(),
    describeSong: vi.fn<ProjectStore['describeSong']>(),
    practise: vi.fn<ProjectStore['practise']>(),
    leaveNaming: vi.fn<ProjectStore['leaveNaming']>(),
    skipCopy: vi.fn<ProjectStore['skipCopy']>(),
    leaveHardToRead: vi.fn<ProjectStore['leaveHardToRead']>(),
    speed: vi.fn<ProjectStore['speed']>(async () => 'fast'),
    choosePiece: vi.fn<ProjectStore['choosePiece']>(),
    keepPiece: vi.fn<ProjectStore['keepPiece']>(),
    skipPiece: vi.fn<ProjectStore['skipPiece']>(),
    dismissAddedPiece: vi.fn<ProjectStore['dismissAddedPiece']>(),
    dismissPieceProblem: vi.fn<ProjectStore['dismissPieceProblem']>(),
    startSong: vi.fn<ProjectStore['startSong']>(),
    openFile: vi.fn<ProjectStore['openFile']>(),
    dismissOpened: vi.fn<ProjectStore['dismissOpened']>(),
    dismissFileProblem: vi.fn<ProjectStore['dismissFileProblem']>(),
    openSong: vi.fn<ProjectStore['openSong']>(),
    readSongs: vi.fn<ProjectStore['readSongs']>(),
    editSong: vi.fn<ProjectStore['editSong']>(),
    deleteSong: vi.fn<ProjectStore['deleteSong']>(),
    changeSettings: vi.fn<ProjectStore['changeSettings']>(),
    changeScore: vi.fn<ProjectStore['changeScore']>(),
    addTake: vi.fn<ProjectStore['addTake']>(),
    changeKept: vi.fn<ProjectStore['changeKept']>(() => 'done'),
    addIdeaTake: vi.fn<ProjectStore['addIdeaTake']>(),
    readVoices: vi.fn<ProjectStore['readVoices']>(async () => ({})),
    deleteVoice: vi.fn<ProjectStore['deleteVoice']>(),
    changeMarks: vi.fn<ProjectStore['changeMarks']>(),
    undo: vi.fn<ProjectStore['undo']>(),
    redo: vi.fn<ProjectStore['redo']>(),
    resetScore: vi.fn<ProjectStore['resetScore']>(),
    saveFile: vi.fn<ProjectStore['saveFile']>(),
    saveCopy: vi.fn<ProjectStore['saveCopy']>(),
    saveMusic: vi.fn<ProjectStore['saveMusic']>(async () => {}),
    addMusic: vi.fn<ProjectStore['addMusic']>(async () => ({ added: 0, failed: false })),
    leaveMusic: vi.fn<ProjectStore['leaveMusic']>(),
    ...state,
  };
  const router = createMemoryRouter(
    [{ element: <Outlet context={store.open} />, children: [{ path: '*', element: ui }] }],
    { initialEntries: [path] },
  );
  const view = render(
    <I18nProvider locale="en" messages={english}>
      <ProjectContext value={store}>
        <RouterProvider router={router} />
      </ProjectContext>
    </I18nProvider>,
  );
  return { ...view, store, user: userEvent.setup({ applyAccept: false }), path: () => router.state.location.pathname };
}
