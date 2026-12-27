import { screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { vi } from 'vitest';
import type { ScoreEditor } from '@/app/components/editor/useScoreEditor';
import type { OpenProject, ProjectStore } from '@/logic/project/projectStore';
import { WithEditor } from '@/stories/WithEditor';
import { sampleOpen } from './projects';
import { renderInApp } from './renderInApp';

/** Renders part of the editor with a real one behind it. The sample song starts G4 A4 B4 C5, in crotchets. */
export function renderWithEditor(
  part: (editor: ScoreEditor) => ReactNode,
  { selected, ...over }: { selected?: number } & Partial<OpenProject> = {},
) {
  const changeScore = vi.fn<ProjectStore['changeScore']>();
  const view = renderInApp(<WithEditor selected={selected}>{part}</WithEditor>, {
    open: { ...sampleOpen(), ...over },
    changeScore,
  });
  return {
    ...view,
    press: (name: string) => view.user.click(screen.getByRole('button', { name })),
    changed: () => changeScore.mock.lastCall?.[0],
  };
}
