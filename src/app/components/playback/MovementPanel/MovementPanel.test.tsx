import { screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { renderInApp } from '@/test/renderInApp';
import { MovementPanel } from './MovementPanel';

const movements = {
  parts: [
    { measure: 0, label: 'I. Allegro' },
    { measure: 8, label: 'II. Andante' },
  ],
  current: 0,
  go: vi.fn(),
  next: vi.fn(),
  previous: vi.fn(),
};

test('shows the movement that is playing, and goes to another', async () => {
  const { user } = renderInApp(<MovementPanel movements={movements} />);
  await user.click(screen.getByRole('button', { name: /Movement.*I\. Allegro/ }));
  expect(screen.getByText('Bar 9')).toBeInTheDocument();
  await user.click(screen.getByRole('radio', { name: /II\. Andante/ }));
  expect(movements.go).toHaveBeenCalledWith(8);
});
