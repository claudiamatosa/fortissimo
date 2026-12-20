import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { renderInApp } from '@/test/renderInApp';
import { CodeOnGitHub } from './CodeOnGitHub';

test('links to the code of fortissimo in a new tab', () => {
  renderInApp(<CodeOnGitHub />);
  const link = screen.getByRole('link', { name: 'Code on GitHub (opens in a new tab)' });
  expect(link).toHaveAttribute('href', 'https://github.com/claudiamatosa/fortissimo');
  expect(link).toHaveAttribute('target', '_blank');
  expect(link).toHaveAttribute('rel', 'noopener noreferrer');
});
