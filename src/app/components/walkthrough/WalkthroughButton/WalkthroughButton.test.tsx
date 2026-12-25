import { screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { WalkthroughContext } from '@/app/hooks/useWalkthrough';
import { renderInApp } from '@/test/renderInApp';
import { WalkthroughButton } from './WalkthroughButton';

test('opens the walkthroughs, and starts the one that is chosen', async () => {
  const start = vi.fn();
  const { user } = renderInApp(
    <WalkthroughContext value={{ start }}>
      <WalkthroughButton />
    </WalkthroughContext>,
  );
  await user.click(screen.getByRole('button', { name: 'Walkthrough' }));
  expect(screen.getByRole('heading', { name: 'Walkthrough' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: /For composers/ }));
  expect(start).toHaveBeenCalledExactlyOnceWith('composer');
  expect(screen.queryByRole('heading', { name: 'Walkthrough' })).not.toBeInTheDocument();
});

test('does nothing where there is no walkthrough to start', async () => {
  const { user } = renderInApp(<WalkthroughButton />);
  await user.click(screen.getByRole('button', { name: 'Walkthrough' }));
  await user.click(screen.getByRole('button', { name: /For students/ }));
  expect(screen.queryByRole('heading', { name: 'Walkthrough' })).not.toBeInTheDocument();
});
