import type { PencilMark } from '@claudiamatosa/fortissimo-core/score/marks';
import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import type { Pencil } from '@/app/hooks/usePencil';
import { sampleOpen, sampleProject } from '@/test/projects';
import { renderInApp } from '@/test/renderInApp';
import { PencilLayer } from './PencilLayer';

const measures = [{ start: 0, end: 3840, left: 0, right: 480, inner: 30, top: 40, gap: 10 }];
const anchors = [{ start: 0, x: 60, top: 50, bottom: 80 }];
const marks: PencilMark[] = [
  { id: 1, colour: 'red', kind: 'words', at: 0, by: [0, 7], text: 'light bow' },
  {
    id: 2,
    colour: 'blue',
    kind: 'beside',
    at: 0,
    lines: [
      [
        [0, 6],
        [3, 6],
      ],
    ],
  },
  { id: 3, colour: 'blue', kind: 'words', at: 9600, by: [0, 7], text: 'not on this page' },
];
const { settings } = sampleProject();
const setUp = (pencil?: Partial<Pencil>, isShown = true) =>
  renderInApp(<PencilLayer measures={measures} anchors={anchors} pencil={pencil as Pencil} />, {
    open: { ...sampleOpen({ settings: { ...settings, pencil: isShown } }), marks },
  });

test('shows what is written on the part that is drawn, also in words', () => {
  setUp();
  expect(screen.getByTestId('pencil-marks').querySelectorAll('[data-mark]')).toHaveLength(2);
  expect(screen.getByRole('list', { name: 'Pencil marks' })).toHaveTextContent('light bow');
  expect(screen.queryByRole('application')).not.toBeInTheDocument();
});

test('hides marks, until someone writes', () => {
  const { unmount } = setUp(undefined, false);
  expect(screen.queryByTestId('pencil-marks')).not.toBeInTheDocument();
  unmount();
  setUp({ on: true, tool: 'draw', colour: 'red' }, false);
  expect(screen.getByTestId('pencil-marks')).toBeInTheDocument();
  expect(screen.getByRole('application')).toHaveFocus();
});
