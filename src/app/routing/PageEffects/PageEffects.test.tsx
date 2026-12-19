import { act, screen } from '@testing-library/react';
import { type NavigateFunction, useNavigate } from 'react-router';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { renderInApp } from '@/test/renderInApp';
import { PageEffects } from './PageEffects';

// Newer browsers return a promise here, which once crashed every page change.
const scrollTo = vi.fn(() => Promise.resolve());
beforeEach(() => void vi.stubGlobal('scrollTo', scrollTo));
afterEach(() => {
  vi.unstubAllGlobals();
  scrollTo.mockClear();
});

test('starts each page at the top, with its title focused', async () => {
  let navigate!: NavigateFunction;
  const Page = () => {
    navigate = useNavigate();
    return (
      <>
        <PageEffects />
        <h1 tabIndex={-1}>Title</h1>
      </>
    );
  };
  renderInApp(<Page />);
  scrollTo.mockClear();
  expect(document.body).toHaveFocus();
  await act(async () => navigate('/review'));
  expect(scrollTo).toHaveBeenCalledExactlyOnceWith(0, 0);
  expect(screen.getByRole('heading')).toHaveFocus();
});
