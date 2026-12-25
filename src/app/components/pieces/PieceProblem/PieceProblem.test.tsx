import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { renderInApp } from '@/test/renderInApp';
import { PieceProblem } from './PieceProblem';

test('shows nothing without a problem, or for a piece that isn’t in the catalogue', () => {
  const { unmount } = renderInApp(<PieceProblem />);
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  unmount();
  renderInApp(<PieceProblem />, { pieceProblem: 'unknown' });
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('names the piece, and offers to try again or leave it', async () => {
  const { user, store } = renderInApp(<PieceProblem />, { pieceProblem: 'twinkle' });
  expect(screen.getByRole('alert')).toHaveTextContent('“Twinkle, Twinkle, Little Star” didn’t load.');
  await user.click(screen.getByRole('button', { name: 'Try again' }));
  expect(store.choosePiece).toHaveBeenCalledExactlyOnceWith('twinkle');
  await user.click(screen.getByRole('button', { name: 'Not now' }));
  expect(store.dismissPieceProblem).toHaveBeenCalledOnce();
});
