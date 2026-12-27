import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { expect, test, vi } from 'vitest';
import english from '@/i18n/en.json';
import { I18nProvider } from '@/i18n/I18nProvider';
import { type OpenProject, ProjectContext, type ProjectStore, useOpenProject } from '@/logic/project/projectStore';
import { sampleOpen } from '@/test/projects';
import { RequireProject } from './RequireProject';

const Title = () => <p>{useOpenProject().project.title}</p>;
const visit = (open?: OpenProject) => {
  const openSong = vi.fn();
  const router = createMemoryRouter(
    [{ element: <RequireProject />, children: [{ path: '/songs/:id/review', element: <Title /> }] }],
    { initialEntries: ['/songs/winter/review'] },
  );
  render(
    <I18nProvider locale="en" messages={english}>
      <ProjectContext value={{ open, openSong } as unknown as ProjectStore}>
        <RouterProvider router={router} />
      </ProjectContext>
    </I18nProvider>,
  );
  return openSong;
};

test('gives its pages the open song', () => {
  const openSong = visit(sampleOpen());
  expect(screen.getByText('Winter Song')).toBeInTheDocument();
  expect(openSong).not.toHaveBeenCalled();
});

test.each([undefined, sampleOpen({ id: 'another' })])('reads the song in the address from the library', (open) => {
  const openSong = visit(open);
  expect(screen.getByRole('status')).toHaveTextContent('Opening your song…');
  expect(openSong).toHaveBeenCalledExactlyOnceWith('winter');
});
