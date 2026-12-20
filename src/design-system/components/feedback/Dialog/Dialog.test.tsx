import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, test, vi } from 'vitest';
import { Dialog } from './Dialog';

function setUp() {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  render(
    <Dialog title="Delete it?" confirm="Delete" cancel="Keep" onConfirm={onConfirm} onCancel={onCancel}>
      This can’t be undone.
    </Dialog>,
  );
  return { onConfirm, onCancel, dialog: screen.getByRole('dialog', { name: 'Delete it?' }) };
}

test('explains the question and takes either answer', async () => {
  const { dialog, onConfirm, onCancel } = setUp();
  expect(dialog).toHaveAccessibleDescription('This can’t be undone.');
  await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
  expect(onConfirm).toHaveBeenCalledOnce();
  expect(onCancel).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Keep' }));
  expect(onCancel).toHaveBeenCalledOnce();
});

test('cancels with Escape or a click outside, but not inside', async () => {
  const { dialog, onCancel } = setUp();
  await userEvent.click(screen.getByText('This can’t be undone.'));
  expect(onCancel).not.toHaveBeenCalled();
  await userEvent.click(dialog);
  expect(onCancel).toHaveBeenCalledOnce();
  // Browsers send this for Escape.
  fireEvent(dialog, new Event('cancel'));
  expect(onCancel).toHaveBeenCalledTimes(2);
});

test('takes other actions in place of its buttons', () => {
  render(
    <Dialog title="Read it?" actions={<button type="button">Choose another</button>} onCancel={() => {}}>
      It is blurry.
    </Dialog>,
  );
  expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['Choose another']);
});

function Opener() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      {open && <Dialog title="Shown" close="Close" onCancel={() => setOpen(false)} />}
    </>
  );
}

test('puts the keyboard back where it was once closed', async () => {
  render(<Opener />);
  await userEvent.click(screen.getByRole('button', { name: 'Open' }));
  screen.getByRole('button', { name: 'Close' }).focus();
  await userEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus();
});
