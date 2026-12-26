import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { renderInApp } from '@/test/renderInApp';
import { StepsPanel } from './StepsPanel';

const steps = () => screen.getAllByRole('listitem').map((step) => step.textContent);

test('shows finished, current and waiting steps', () => {
  renderInApp(<StepsPanel step="separate" fraction={0.5} seconds={200} details="song.mp3 · 3:20" />);
  expect(screen.getByRole('complementary', { name: 'Making your violin score' })).toHaveTextContent('song.mp3 · 3:20');
  expect(steps()).toEqual([
    'Get the audio tools ready Done',
    'Separate the voice from the backing Finished 1:40 of 3:20',
    'Find the notes in the melody Waiting',
    'Write the violin score Waiting',
  ]);
});

test('shows the reading steps and the page being read for sheet music', () => {
  renderInApp(<StepsPanel step="pages" fraction={0.5} pages={2} />);
  expect(screen.getByRole('heading', { name: 'Reading your sheet music' })).toBeInTheDocument();
  expect(steps()).toEqual([
    'Get the reading tools ready Done',
    'Find the staves on each page Page 2 of 2',
    'Read the notes Waiting',
    'Write the violin part and the backing Waiting',
  ]);
});

test('shows where the work stopped', () => {
  renderInApp(<StepsPanel step="notes" stopped />);
  expect(steps().slice(2)).toEqual(['Find the notes in the melody Stopped here', 'Write the violin score Not started']);
  expect(document.querySelector('[aria-current]')).toBeNull();
});
