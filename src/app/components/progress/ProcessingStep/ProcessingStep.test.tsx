import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { renderInApp } from '@/test/renderInApp';
import { ProcessingStep } from './ProcessingStep';

test.each([
  ['tools', '132 of 264 MB'],
  ['separate', 'Finished 1:40 of 3:20'],
  ['notes', 'Finished 1:40 of 3:20'],
  ['score', 'Finding the beat and bar lines'],
] as const)('explains what the "%s" step is doing', (step, detail) => {
  renderInApp(<ProcessingStep step={step} state="current" fraction={0.5} seconds={200} />);
  const item = screen.getByRole('listitem');
  expect(item).toHaveAttribute('aria-current', 'step');
  expect(item).toHaveTextContent(detail);
});

test.each([
  ['done', 'Done'],
  ['waiting', 'Waiting'],
  ['stopped', 'Stopped here'],
  ['not-started', 'Not started'],
] as const)('keeps a %s step short', (state, text) => {
  renderInApp(<ProcessingStep step="notes" state={state} fraction={0.5} seconds={200} />);
  expect(screen.getByRole('listitem')).toHaveTextContent(`Find the notes in the melody ${text}`);
  expect(screen.getByRole('listitem')).not.toHaveAttribute('aria-current');
});

test.each([
  ['tools', { sending: { done: 4e6, total: 8e6 } }, 'Send the recording to your server 4 of 8 MB'],
  ['readingTools', { sending: { done: 0, total: 2e5 } }, 'Send the pages to your server 0 of 1 MB'],
  ['tools', { queue: 2 }, 'Send the recording to your server Number 2 in the queue'],
  ['tools', {}, 'Send the recording to your server Getting ready'],
  ['score', {}, 'Write the violin score Finding the beat and bar lines'],
] as const)('explains the "%s" step on a server', (step, progress, text) => {
  renderInApp(<ProcessingStep step={step} state="current" server {...progress} />);
  expect(screen.getByRole('listitem')).toHaveTextContent(text);
});
