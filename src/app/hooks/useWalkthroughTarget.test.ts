import { renderHook } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { useWalkthroughTarget } from './useWalkthroughTarget';

afterEach(() => document.body.replaceChildren());

test('says where the part is once it has been scrolled into view, so that the card never jumps', () => {
  const part = document.createElement('div');
  part.dataset.walkthrough = 'add';
  let top = 116;
  part.getBoundingClientRect = () => new DOMRect(40, top, 800, 493);
  part.scrollIntoView = () => {
    top = 88;
  };
  document.body.append(part);
  const { result } = renderHook(() => useWalkthroughTarget('add'));
  expect(result.current).toEqual({ ready: true, box: { top: 88, left: 40, width: 800, height: 493 } });
});
