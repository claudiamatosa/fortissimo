import { screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { renderInApp } from '@/test/renderInApp';
import { InstallSteps } from './InstallSteps';

test('shows three taps for iOS, after the lead line', () => {
  renderInApp(<InstallSteps device="ios" />);
  expect(screen.getByText('It takes three taps:')).toBeInTheDocument();
  const items = within(screen.getByRole('list')).getAllByRole('listitem');
  expect(items).toHaveLength(3);
  expect(items[1]).toHaveTextContent('Add to Home Screen');
});

test('shows three clicks for Safari on a Mac, after the lead line', () => {
  renderInApp(<InstallSteps device="mac" />);
  expect(screen.getByText('In Safari, it takes three clicks:')).toBeInTheDocument();
  const items = within(screen.getByRole('list')).getAllByRole('listitem');
  expect(items).toHaveLength(3);
  expect(items[1]).toHaveTextContent('Add to Dock');
});
