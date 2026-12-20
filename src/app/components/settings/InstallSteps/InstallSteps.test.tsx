import { screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { renderInApp } from '@/test/renderInApp';
import { InstallSteps } from './InstallSteps';

test('shows three taps for iOS, with the menu icon in the first, then the closing line', () => {
  renderInApp(<InstallSteps device="ios" />);
  const items = within(screen.getByRole('list')).getAllByRole('listitem');
  expect(items).toHaveLength(3);
  expect(items[0]).toHaveTextContent('Tap Share (it might be under in this browser)');
  expect(within(items[0]).getByRole('img', { name: 'the menu' })).toBeInTheDocument();
  expect(items[1]).toHaveTextContent('Add to Home Screen');
  const done = screen.getByText('That’s it! fortissimo will be an app on your device.');
  expect(done.closest('li')).toBeNull();
});

test('shows three clicks for Safari on a Mac, then the closing line', () => {
  renderInApp(<InstallSteps device="mac" />);
  const items = within(screen.getByRole('list')).getAllByRole('listitem');
  expect(items).toHaveLength(3);
  expect(items[1]).toHaveTextContent('Add to Dock');
  expect(screen.getByText('That’s it! fortissimo will be an app on your Mac.')).toBeInTheDocument();
});

test.each([
  ['ios', 'Songs you made in this browser won’t be in the app yet.'],
  ['mac', 'Songs you made in Safari won’t be in the app yet.'],
] as const)('says on %s how to bring songs over, after the closing line and outside the list', (device, start) => {
  renderInApp(<InstallSteps device={device} />);
  const songs = screen.getByText(
    `${start} “Save music” on the Your music page will save them as a file, which you can then open in the app.`,
  );
  expect(songs.tagName).toBe('P');
  expect(songs.closest('li')).toBeNull();
  const done = screen.getByText(/^That’s it!/);
  expect(done.compareDocumentPosition(songs) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});
