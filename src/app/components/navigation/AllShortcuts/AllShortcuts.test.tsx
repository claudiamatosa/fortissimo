import { screen, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { renderInApp } from '@/test/renderInApp';
import { AllShortcuts } from './AllShortcuts';

test('lists the keys of every page, and closes', async () => {
  const onClose = vi.fn();
  const { user } = renderInApp(<AllShortcuts onClose={onClose} />);
  const dialog = within(screen.getByRole('dialog', { name: 'All shortcuts' }));
  expect(dialog.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
    'Everywhere',
    'Practice',
    'Arrange',
    'Compose',
    'Your music',
  ]);
  expect(dialog.getByText('Shift 0 to 4')).toBeInTheDocument();
  expect(dialog.getByText('Cmd S').closest('div')).toHaveTextContent('Cmd Ssave file');
  await user.click(dialog.getByRole('button', { name: 'Close' }));
  expect(onClose).toHaveBeenCalledOnce();
});
