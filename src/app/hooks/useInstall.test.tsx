import { act, renderHook } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { useInstall } from './useInstall';

test('starts as unavailable, then offers the prompt once the browser sends the event', async () => {
  const prompt = vi.fn().mockResolvedValue(undefined);
  const { result } = renderHook(() => useInstall());
  expect(result.current.state).toBe('unavailable');
  act(() => {
    window.dispatchEvent(
      Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
        prompt,
        userChoice: Promise.resolve({ outcome: 'accepted' }),
      }),
    );
  });
  expect(result.current.state).toBe('prompt');
  let accepted = false;
  await act(async () => {
    accepted = await result.current.install();
  });
  expect(prompt).toHaveBeenCalled();
  expect(accepted).toBe(true);
  expect(result.current.state).toBe('unavailable');
});
