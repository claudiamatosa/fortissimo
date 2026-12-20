import { screen, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { renderInApp } from '@/test/renderInApp';
import { InstallStepsDialog } from './InstallStepsDialog';

test.each([
  ['ios', 'Adding fortissimo to your Home Screen'],
  ['mac', 'Adding fortissimo to your Dock'],
] as const)('shows the three steps for %s, and closes with "Done"', async (device, title) => {
  const onClose = vi.fn();
  const { user } = renderInApp(<InstallStepsDialog device={device} onClose={onClose} />);
  const dialog = within(screen.getByRole('dialog', { name: title }));
  expect(dialog.getAllByRole('listitem')).toHaveLength(3);
  await user.click(dialog.getByRole('button', { name: 'Done' }));
  expect(onClose).toHaveBeenCalledOnce();
});
