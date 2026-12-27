import { screen, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { PIECES, type Piece } from '@/logic/pieces/catalogue';
import { renderInApp } from '@/test/renderInApp';
import { PieceList } from './PieceList';

const [first, second, third] = PIECES;
const pieces: Piece[] = [first, second, { ...third, level: 'advanced' }];

test('lists the pieces by level, without a heading for a level that has none', async () => {
  const onChoose = vi.fn();
  const { user } = renderInApp(<PieceList pieces={pieces} onChoose={onChoose} />);
  const list = within(screen.getByRole('region', { name: 'Or start with a piece that’s ready to play' }));
  expect(list.getAllByRole('heading', { level: 3 }).map(({ textContent }) => textContent)).toEqual([
    'Beginner',
    'Advanced',
  ]);
  expect(within(list.getByRole('list', { name: 'Beginner' })).getAllByRole('button')).toHaveLength(2);
  const [button] = within(list.getByRole('list', { name: 'Advanced' })).getAllByRole('button');
  expect(button).toHaveAccessibleName(`${third.title}, ${third.composer}`);
  await user.click(button);
  expect(onChoose).toHaveBeenCalledExactlyOnceWith(third.id);
});

test('shows nothing when every piece is among the songs', () => {
  renderInApp(<PieceList pieces={[]} onChoose={() => {}} />);
  expect(screen.queryByRole('region')).not.toBeInTheDocument();
});

test('says that a piece is opening', () => {
  renderInApp(<PieceList pieces={pieces} choosing={first.id} onChoose={() => {}} />);
  expect(screen.getByRole('button', { name: new RegExp(first.title) })).toHaveAttribute('aria-busy', 'true');
  expect(screen.getByRole('status')).toHaveTextContent('Opening your song…');
});
