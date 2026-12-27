import { screen, waitFor } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { removeModels, storedModelBytes } from '@/logic/engine/models';
import { makeScoresHere, makeScoresOn } from '@/logic/server/setting';
import { renderInApp } from '@/test/renderInApp';
import { AudioTools } from './AudioTools';

vi.mock('@/logic/engine/models', () => ({ storedModelBytes: vi.fn(), removeModels: vi.fn(async () => true) }));

test('says how much space the tools take, and removes them', async () => {
  vi.mocked(storedModelBytes).mockResolvedValue(263_699_053);
  const { user } = renderInApp(<AudioTools />);
  expect(await screen.findByRole('heading', { name: 'Music tools use 264 MB' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Remove music tools' }));
  expect(removeModels).toHaveBeenCalledOnce();
  await waitFor(() => expect(screen.queryByRole('heading')).not.toBeInTheDocument());
});

test.each([async () => 0, async () => Promise.reject(new Error('blocked'))])(
  'stays away without any',
  async (stored) => {
    vi.mocked(storedModelBytes).mockImplementation(stored);
    renderInApp(<AudioTools />);
    await waitFor(() => expect(storedModelBytes).toHaveBeenCalled());
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  },
);

test('says that the tools aren’t needed while a server is used', async () => {
  vi.mocked(storedModelBytes).mockResolvedValue(263_699_053);
  makeScoresOn({ address: 'https://scores.example.org' });
  renderInApp(<AudioTools />);
  expect(await screen.findByText(/You’re using a server at the moment/)).toBeInTheDocument();
  makeScoresHere();
});
