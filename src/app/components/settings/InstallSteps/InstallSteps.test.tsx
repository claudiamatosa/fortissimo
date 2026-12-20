import { screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { renderInApp } from '@/test/renderInApp';
import { InstallSteps } from './InstallSteps';

test('shows three taps for iOS, with the menu icon in the first, then the closing line', () => {
  renderInApp(<InstallSteps device="ios" />);
  const items = within(screen.getByRole('list')).getAllByRole('listitem');
  expect(items).toHaveLength(3);
  expect(items[0]).toHaveTextContent('Tap Share');
  expect(within(items[0]).getByRole('img', { name: 'menu' })).toBeInTheDocument();
  expect(items[1]).toHaveTextContent('Add to Home Screen');
  const done = screen.getByText('That’s it! fortissimo will be an app on your iPhone or iPad.');
  expect(done.closest('li')).toBeNull();
});

test('shows three clicks for Safari on a Mac, then the closing line', () => {
  renderInApp(<InstallSteps device="mac" />);
  const items = within(screen.getByRole('list')).getAllByRole('listitem');
  expect(items).toHaveLength(3);
  expect(items[1]).toHaveTextContent('Add to Dock');
  expect(screen.getByText('That’s it! fortissimo will be an app on your Mac.')).toBeInTheDocument();
});
