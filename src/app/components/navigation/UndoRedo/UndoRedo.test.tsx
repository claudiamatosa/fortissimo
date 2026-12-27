import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { EXAMPLE_ID } from '@/logic/project/example';
import { newSong } from '@/logic/project/newSong';
import { sampleOpen } from '@/test/projects';
import { renderInApp } from '@/test/renderInApp';
import { UndoRedo } from './UndoRedo';

const save = () => screen.getByRole('button', { name: 'Save file' });

test.each([
  ['has no file yet', undefined],
  ['has changes that the file doesn’t', { at: 1, changed: true }],
])('saves the file from the button after redo when the song %s', async (_, copy) => {
  const { user, store } = renderInApp(<UndoRedo />, { open: sampleOpen({ copy }) });
  const buttons = screen.getAllByRole('button');
  expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual(['Undo', 'Redo', 'Save file']);
  expect(save()).toBeEnabled();
  await user.click(save());
  expect(store.saveFile).toHaveBeenCalledOnce();
});

test('greys the button out when the file has every change', () => {
  renderInApp(<UndoRedo />, { open: sampleOpen({ copy: { at: 1 } }) });
  expect(save()).toBeDisabled();
});

test('greys the button out where there is nothing to save: an empty page and the example', () => {
  const blank = renderInApp(<UndoRedo />, { open: sampleOpen({}, newSong('New song')) });
  expect(save()).toBeDisabled();
  blank.unmount();
  renderInApp(<UndoRedo />, { open: sampleOpen({ id: EXAMPLE_ID }) });
  expect(save()).toBeDisabled();
});
