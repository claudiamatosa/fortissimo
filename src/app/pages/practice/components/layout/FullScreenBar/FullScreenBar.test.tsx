import { screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { renderInApp } from '@/test/renderInApp';
import { FullScreenBar } from './FullScreenBar';

/** As in a window with too little room for the words. */
const withoutRoom = () => {
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(500);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(100);
};
afterEach(() => void vi.restoreAllMocks());

test('shows the name of the piece, which gets focus, and closes', async () => {
  const onClose = vi.fn();
  const { user } = renderInApp(<FullScreenBar title="Winter Song" onClose={onClose} />);
  const name = screen.getByRole('heading', { level: 1, name: 'Winter Song' });
  expect(name).toHaveFocus();
  expect(name).toHaveAttribute('translate', 'no');
  await user.click(screen.getByRole('button', { name: 'Close full screen' }));
  expect(onClose).toHaveBeenCalledOnce();
});

test('shows all of a name that is cut short, from the name itself', async () => {
  withoutRoom();
  const { user } = renderInApp(<FullScreenBar title="Winter Song" onClose={vi.fn()} />);
  await user.click(screen.getByRole('button', { name: 'Winter Song' }));
  expect(screen.getByTestId('whole-text')).toHaveTextContent('Winter Song');
});
