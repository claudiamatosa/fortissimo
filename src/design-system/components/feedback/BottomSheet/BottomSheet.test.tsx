import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { BottomSheet } from './BottomSheet';

const props = { closeLabel: 'Close', children: <p>Choices</p> };

test('opens with a name, and closes with the button or by pressing outside', async () => {
  const onClose = vi.fn();
  const { unmount } = render(<BottomSheet {...props} title="Speed" onClose={onClose} />);
  await userEvent.click(screen.getByText('Choices'));
  expect(onClose).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(onClose).toHaveBeenCalledOnce();
  unmount();
  render(<BottomSheet {...props} title="Speed" onClose={onClose} />);
  await userEvent.click(screen.getByRole('dialog', { name: 'Speed' }));
  expect(onClose).toHaveBeenCalledTimes(2);
});

test('moves the focus to the name of another part, and can go back', async () => {
  const back = { label: 'Back to More', onClick: vi.fn() };
  const { rerender } = render(<BottomSheet {...props} title="More" onClose={vi.fn()} />);
  expect(screen.queryByRole('button', { name: 'Back to More' })).toBeNull();
  rerender(<BottomSheet {...props} title="Level" back={back} onClose={vi.fn()} />);
  expect(screen.getByRole('heading', { name: 'Level' })).toHaveFocus();
  await userEvent.click(screen.getByRole('button', { name: 'Back to More' }));
  expect(back.onClick).toHaveBeenCalledOnce();
});
