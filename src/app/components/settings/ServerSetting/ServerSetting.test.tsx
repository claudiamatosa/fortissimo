import { act, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import type { FailureReason } from '@/logic/engine/types';
import { checkServer } from '@/logic/server/inWorker';
import { chosenServer, makeScoresOn } from '@/logic/server/setting';
import { renderInApp } from '@/test/renderInApp';
import { ServerSetting } from './ServerSetting';

vi.mock('@/logic/server/inWorker', () => ({ checkServer: vi.fn() }));
beforeEach(() => {
  localStorage.clear();
  vi.mocked(checkServer).mockReset().mockResolvedValue(undefined);
});

async function fillIn(address: string, key?: string) {
  const { user } = renderInApp(<ServerSetting />);
  await user.click(screen.getByRole('radio', { name: 'A server' }));
  await user.type(screen.getByLabelText('Address of the server'), address);
  if (key) await user.type(screen.getByLabelText(/^API key/), key);
  await user.click(screen.getByRole('button', { name: 'Connect' }));
  return user;
}

test('makes scores on this device at first, and explains it', () => {
  renderInApp(<ServerSetting />);
  expect(screen.getByRole('radio', { name: 'This device' })).toBeChecked();
  expect(screen.getByText(/nothing is uploaded/)).toBeInTheDocument();
  expect(screen.queryByLabelText('Address of the server')).not.toBeInTheDocument();
});

test('changes nothing until a server has answered', async () => {
  const { user } = renderInApp(<ServerSetting />);
  await user.click(screen.getByRole('radio', { name: 'A server' }));
  expect(screen.getByRole('status')).toHaveTextContent('Until there is a connection');
  expect(chosenServer()).toBeUndefined();
});

test('shows what the address and the server need, beside the address', async () => {
  const { user } = renderInApp(<ServerSetting />);
  await user.click(screen.getByRole('radio', { name: 'A server' }));
  expect(screen.getByLabelText('Address of the server')).toHaveAccessibleDescription(
    `It should start with https:// unless the server runs on this device. ALLOWED_ORIGINS in the settings of the server needs ${location.origin}.`,
  );
});

test('uses a server that has answered', async () => {
  await fillIn('scores.example.org/', ' example-key ');
  const server = { address: 'https://scores.example.org', key: 'example-key' };
  expect(checkServer).toHaveBeenCalledWith(server);
  expect(await screen.findByText('Connected. New scores will be made on scores.example.org.')).toBeInTheDocument();
  expect(chosenServer()).toEqual(server);
});

test.each<[FailureReason, string]>([
  ['server-offline', `needs ${location.origin}`],
  ['server-key', 'the API key is missing or wrong'],
  ['server-failed', 'it isn’t a fortissimo-api server'],
])('explains %s and stays on this device', async (reason, text) => {
  vi.mocked(checkServer).mockResolvedValue(reason);
  await fillIn('https://scores.example.org');
  expect(screen.getByRole('status')).toHaveTextContent(text);
  expect(chosenServer()).toBeUndefined();
});

test('tries no address that isn’t one', async () => {
  await fillIn('http://scores.example.org');
  expect(screen.getByRole('status')).toHaveTextContent('It should start with https://');
  expect(checkServer).not.toHaveBeenCalled();
});

test('goes back to this device, and remembers the server', async () => {
  makeScoresOn({ address: 'https://scores.example.org', key: 'example-key' });
  const { user } = renderInApp(<ServerSetting />);
  expect(screen.getByRole('radio', { name: 'A server' })).toBeChecked();
  await user.click(screen.getByRole('radio', { name: 'This device' }));
  expect(chosenServer()).toBeUndefined();
  await user.click(screen.getByRole('radio', { name: 'A server' }));
  expect(screen.getByLabelText('Address of the server')).toHaveValue('https://scores.example.org');
  expect(screen.getByLabelText(/^API key/)).toHaveValue('example-key');
});

test('leaves out an answer that comes after going back to this device', async () => {
  let answer!: () => void;
  vi.mocked(checkServer).mockReturnValue(new Promise((resolve) => (answer = () => resolve(undefined))));
  const user = await fillIn('https://scores.example.org');
  expect(screen.getByRole('status')).toHaveTextContent('Connecting…');
  await user.click(screen.getByRole('radio', { name: 'This device' }));
  await act(async () => answer());
  expect(chosenServer()).toBeUndefined();
});
