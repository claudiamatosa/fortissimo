import type { ScoreChange } from '@claudiamatosa/fortissimo-core/score/describe';
import { screen, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import type { OpenProject } from '@/logic/project/projectStore';
import { sampleOpen, sheetProject } from '@/test/projects';
import { renderInApp } from '@/test/renderInApp';
import { ChangesPanel } from './ChangesPanel';

const note = (midi: number) => ({ start: 0, length: 960, midi });
const CHANGES: [ScoreChange, string][] = [
  [{ kind: 'pitch', at: 0, from: note(67), to: note(69) }, 'G4 became A4, bar 1'],
  [{ kind: 'length', at: 0, item: note(67) }, 'G4 has another length, bar 1'],
  [{ kind: 'moved', at: 3840, item: note(67) }, 'G4 moved, bar 2'],
  [{ kind: 'added', at: 0, item: { start: 0, length: 960 } }, 'Rest added, bar 1'],
  [{ kind: 'deleted', at: 0, item: note(67) }, 'G4 became a rest, bar 1'],
  [{ kind: 'symbol', at: 0, symbol: 'slur', on: true }, 'Slur added, bar 1'],
  [{ kind: 'symbol', at: 0, symbol: 'tie', on: false }, 'Tie removed, bar 1'],
  [{ kind: 'symbol', at: 0, symbol: 'finger-2', on: true }, 'Second finger added, bar 1'],
  [{ kind: 'symbol', at: 0, symbol: 'string-D', on: true }, 'D string added, bar 1'],
  [{ kind: 'ends', at: 0, span: 'slur' }, 'Slur covers other notes, bar 1'],
  [{ kind: 'sign', at: 0, sign: 'dc-al-fine', on: true }, 'D.C. al Fine added, bar 1'],
  [{ kind: 'sign', at: 0, sign: 'repeat-end', on: false }, 'End repeat removed, bar 1'],
  [{ kind: 'tuplet', at: 0, actual: 3, on: true }, 'New triplet, bar 1'],
  [{ kind: 'tuplet', at: 0, actual: 3, on: false }, 'No longer a triplet, bar 1'],
  [{ kind: 'other', at: 0 }, 'Notes changed, bar 1'],
];

const setUp = (over: Partial<OpenProject> = {}, open = sampleOpen()) => {
  const onShow = vi.fn();
  const changed = {
    changes: CHANGES.length + 2,
    listChanges: () => ({ changes: CHANGES.map(([change]) => change), earlier: 2 }),
  };
  const view = renderInApp(<ChangesPanel onShow={onShow} />, { open: { ...open, ...changed, ...over } });
  return { ...view, onShow, show: () => view.user.click(screen.getByRole('button', { name: /changes$/ })) };
};

test('has nothing to open before the first change', () => {
  setUp({ changes: 0 });
  expect(screen.getByTestId('changes')).toHaveTextContent('No changes yet');
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

test('says what each change did, latest first', async () => {
  const { show } = setUp();
  await show();
  const lines = screen.getAllByRole('listitem').map((line) => line.textContent!.replace(/Show$/, ''));
  expect(lines).toEqual([...CHANGES.map(([, text]) => text).reverse(), '2 earlier changes']);
});

test('goes to where a change is, and closes', async () => {
  const { show, user, onShow } = setUp();
  await show();
  await user.click(screen.getByRole('button', { name: 'Show: G4 moved, bar 2' }));
  expect(onShow).toHaveBeenCalledExactlyOnceWith(3840);
  expect(screen.queryByRole('list')).not.toBeInTheDocument();
});

test('resets the score only after asking', async () => {
  const { show, user, store } = setUp();
  await show();
  await user.click(screen.getByRole('button', { name: 'Reset score' }));
  expect(store.resetScore).not.toHaveBeenCalled();
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Reset score' }));
  expect(store.resetScore).toHaveBeenCalledOnce();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('speaks of levels only where there are some', async () => {
  const { show } = setUp({}, sampleOpen({}, sheetProject()));
  await show();
  expect(screen.queryByText('Other levels keep their own changes.')).not.toBeInTheDocument();
});
