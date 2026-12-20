import { screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { renderInApp } from '@/test/renderInApp';
import { LeaveDialog } from './LeaveDialog';

test('offers to stay, to leave, or to save a copy first', async () => {
  const answers = { onStay: vi.fn(), onLeave: vi.fn(), onSave: vi.fn() };
  const { user } = renderInApp(<LeaveDialog {...answers} />);
  expect(screen.getByRole('dialog', { name: 'Leave this song?' })).toHaveAccessibleDescription(/would be lost/);
  for (const [name, answer] of [
    ['Stay', answers.onStay],
    ['Leave', answers.onLeave],
    ['Save file', answers.onSave],
  ] as const) {
    await user.click(screen.getByRole('button', { name }));
    expect(answer).toHaveBeenCalledOnce();
  }
});
