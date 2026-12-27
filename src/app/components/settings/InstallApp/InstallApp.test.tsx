import { act, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { useInstall } from '@/app/hooks/useInstall';
import type { InstallState } from '@/logic/install/installState';
import { renderInApp } from '@/test/renderInApp';
import { InstallApp } from './InstallApp';

vi.mock('@/app/hooks/useInstall', async (original) => ({ ...(await original<object>()), useInstall: vi.fn() }));

const HINT = /If you install fortissimo, it will open like any other app/;

function useState(state: InstallState, install = vi.fn().mockResolvedValue(true)) {
  vi.mocked(useInstall).mockReturnValue({ state, install });
  return install;
}

afterEach(() => vi.resetAllMocks());

test('prompt: offers a button that opens the install sheet', async () => {
  const install = useState('prompt');
  const { user } = renderInApp(<InstallApp />);
  expect(screen.getByRole('heading', { name: 'Install' })).toBeInTheDocument();
  expect(screen.getByText(HINT)).toBeInTheDocument();
  expect(screen.queryByRole('list')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Install fortissimo' }));
  expect(install).toHaveBeenCalledTimes(1);
});

test.each(['ios', 'mac'] as const)('%s: shows the steps and no button', (state) => {
  useState(state);
  renderInApp(<InstallApp />);
  expect(screen.getByText(HINT)).toBeInTheDocument();
  expect(screen.getByRole('list')).toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

test('installed: shows that it is installed, with no hint, button or steps', () => {
  useState('installed');
  renderInApp(<InstallApp />);
  expect(screen.getByRole('heading', { name: 'Install' })).toBeInTheDocument();
  expect(screen.getByText('fortissimo is installed on this device.')).toBeInTheDocument();
  expect(screen.queryByText(HINT)).not.toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
  expect(screen.queryByRole('list')).not.toBeInTheDocument();
});

test('unavailable: shows nothing', () => {
  useState('unavailable');
  const { container } = renderInApp(<InstallApp />);
  expect(screen.queryByRole('heading', { name: 'Install' })).not.toBeInTheDocument();
  expect(container.querySelector('section')).toBeNull();
});

test('appears when the browser sends the install event', async () => {
  const real = await vi.importActual<typeof import('@/app/hooks/useInstall')>('@/app/hooks/useInstall');
  vi.mocked(useInstall).mockImplementation(real.useInstall);
  renderInApp(<InstallApp />);
  expect(screen.queryByRole('button', { name: 'Install fortissimo' })).not.toBeInTheDocument();
  act(() => {
    window.dispatchEvent(
      Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
        prompt: vi.fn().mockResolvedValue(undefined),
        userChoice: Promise.resolve({ outcome: 'accepted' }),
      }),
    );
  });
  expect(screen.getByRole('button', { name: 'Install fortissimo' })).toBeInTheDocument();
});
