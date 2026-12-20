import { fireEvent, render, renderHook, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { useSaveKey } from './useSaveKey';

const press = (target: Window | Element, keys: object) => {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...keys });
  fireEvent(target, event);
  return event;
};

test('saves with Ctrl S and Cmd S, in place of the browser saving the page', () => {
  const save = vi.fn();
  renderHook(() => useSaveKey(save));
  expect(press(window, { key: 's', ctrlKey: true }).defaultPrevented).toBe(true);
  expect(press(window, { key: 'S', metaKey: true }).defaultPrevented).toBe(true);
  expect(save).toHaveBeenCalledTimes(2);
});

test('leaves other keys alone', () => {
  const save = vi.fn();
  renderHook(() => useSaveKey(save));
  const others = [
    { key: 's' },
    { key: 'a', ctrlKey: true },
    { key: 's', ctrlKey: true, shiftKey: true },
    { key: 's', metaKey: true, altKey: true },
  ];
  for (const keys of others) expect(press(window, keys).defaultPrevented).toBe(false);
  expect(save).not.toHaveBeenCalled();
});

test('saves while something is being typed, too', () => {
  const save = vi.fn();
  function Page() {
    useSaveKey(save);
    return <input aria-label="Name" />;
  }
  render(<Page />);
  press(screen.getByLabelText('Name'), { key: 's', ctrlKey: true });
  expect(save).toHaveBeenCalledOnce();
});

test('stops listening when the song is closed', () => {
  const save = vi.fn();
  const { unmount } = renderHook(() => useSaveKey(save));
  unmount();
  expect(press(window, { key: 's', ctrlKey: true }).defaultPrevented).toBe(false);
  expect(save).not.toHaveBeenCalled();
});

test('saves once while the keys are held down, and still keeps the browser from saving the page', () => {
  const save = vi.fn();
  renderHook(() => useSaveKey(save));
  press(window, { key: 's', ctrlKey: true });
  expect(press(window, { key: 's', ctrlKey: true, repeat: true }).defaultPrevented).toBe(true);
  expect(press(window, { key: 's', ctrlKey: true, repeat: true }).defaultPrevented).toBe(true);
  expect(save).toHaveBeenCalledOnce();
});

test('saves with the S key on keyboards that write other letters, such as Russian and Greek ones', () => {
  const save = vi.fn();
  renderHook(() => useSaveKey(save));
  expect(press(window, { key: 'ы', code: 'KeyS', ctrlKey: true }).defaultPrevented).toBe(true);
  expect(press(window, { key: 'σ', code: 'KeyS', metaKey: true }).defaultPrevented).toBe(true);
  expect(save).toHaveBeenCalledTimes(2);
});

test('goes by the letter on keyboards that have S on another key, such as Dvorak', () => {
  const save = vi.fn();
  renderHook(() => useSaveKey(save));
  expect(press(window, { key: 'o', code: 'KeyS', ctrlKey: true }).defaultPrevented).toBe(false);
  expect(save).not.toHaveBeenCalled();
  expect(press(window, { key: 's', code: 'Semicolon', ctrlKey: true }).defaultPrevented).toBe(true);
  expect(save).toHaveBeenCalledOnce();
});
