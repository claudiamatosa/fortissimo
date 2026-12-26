import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { WholeText } from './WholeText';

const NAME = 'Twenty-Four Progressive Lessons for the Violin';
const whole = () => screen.queryByTestId('whole-text');
const show = () => {
  const user = userEvent.setup();
  render(
    <div>
      <WholeText text={NAME} />
      <button type="button">Elsewhere</button>
    </div>,
  );
  return { user, words: screen.getByText(NAME) };
};

describe('when the words are cut', () => {
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(500);
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(100);
  });
  afterEach(() => void vi.restoreAllMocks());

  test('shows all of them on hover, only for the eyes, until the pointer leaves', async () => {
    const { user, words } = show();
    await user.hover(words);
    expect(whole()).toHaveTextContent(NAME);
    expect(whole()).toHaveAttribute('aria-hidden', 'true');
    await user.unhover(words);
    expect(whole()).not.toBeInTheDocument();
  });

  test('shows them on a tap, and hides them on the next', async () => {
    const { user, words } = show();
    await user.pointer({ keys: '[TouchA]', target: words });
    expect(whole()).toBeInTheDocument();
    await user.pointer({ keys: '[TouchA]', target: words });
    expect(whole()).not.toBeInTheDocument();
  });

  test('has a button with the same words for the keyboard, which shows and hides all of them', async () => {
    const { user } = show();
    const button = screen.getByRole('button', { name: NAME });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    await user.tab();
    expect(button).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(whole()).toBeInTheDocument();
    expect(button).toHaveAttribute('aria-expanded', 'true');
    await user.keyboard('{Enter}');
    expect(whole()).not.toBeInTheDocument();
  });

  test('hides them on a tap elsewhere, and with Escape', async () => {
    const { user, words } = show();
    await user.pointer({ keys: '[TouchA]', target: words });
    await user.pointer({ keys: '[TouchA]', target: screen.getByRole('button', { name: 'Elsewhere' }) });
    expect(whole()).not.toBeInTheDocument();
    await user.pointer({ keys: '[TouchA]', target: words });
    await user.keyboard('{Escape}');
    expect(whole()).not.toBeInTheDocument();
  });

  test('keeps them on a click with a mouse', async () => {
    const { user, words } = show();
    await user.click(words);
    expect(whole()).toBeInTheDocument();
  });
});

test('shows nothing more when the words fit', async () => {
  const { user, words } = show();
  await user.hover(words);
  await user.click(words);
  expect(whole()).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: NAME })).not.toBeInTheDocument();
});

test('notices when the room for the words changes', () => {
  const room = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(500);
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(300);
  let resize!: () => void;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(changed: () => void) {
        resize = changed;
      }
      observe() {}
      disconnect() {}
    },
  );
  show();
  expect(screen.queryByRole('button', { name: NAME })).not.toBeInTheDocument();
  room.mockReturnValue(100);
  act(() => resize());
  expect(screen.getByRole('button', { name: NAME })).toBeInTheDocument();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test('shows the words again without the arrow, once they fit in the room that it takes too', () => {
  let resize!: () => void;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(changed: () => void) {
        resize = changed;
      }
      observe() {}
      disconnect() {}
    },
  );
  // As with the letters of the app, which are narrower than those before them.
  const needed = vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(130);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return this.closest('button') ? 84 : 108;
  });
  show();
  expect(screen.getByRole('button', { name: NAME })).toBeInTheDocument();
  needed.mockReturnValue(105);
  act(() => resize());
  expect(screen.queryByRole('button', { name: NAME })).not.toBeInTheDocument();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
