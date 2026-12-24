import { fireEvent, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { renderInApp } from '@/test/renderInApp';
import { PlaybackBar } from './PlaybackBar';

const playback = {
  playing: false,
  position: 4,
  duration: 198,
  pace: [{ from: 0, speed: 1 }],
  toggle: vi.fn(),
  seek: vi.fn(),
};

test('plays and moves through the score', async () => {
  const { user } = renderInApp(<PlaybackBar playback={playback} place="Bar 2 of 79" />);
  const bar = screen.getByRole('region', { name: 'Playback' });
  expect(bar).toHaveTextContent('Bar 2 of 790:04 of 3:18');
  await user.click(screen.getByRole('button', { name: 'Play' }));
  expect(playback.toggle).toHaveBeenCalledOnce();
  const slider = screen.getByRole('slider', { name: 'Position' });
  expect(slider).toHaveAttribute('aria-valuetext', '0:04, Bar 2 of 79');
  fireEvent.change(slider, { target: { value: '60' } });
  expect(playback.seek).toHaveBeenCalledExactlyOnceWith(60);
});

test('shows how long it takes at the chosen speed', () => {
  renderInApp(<PlaybackBar playback={{ ...playback, position: 60, pace: [{ from: 0, speed: 0.5 }] }} place="" />);
  expect(screen.getByTestId('playback-time')).toHaveTextContent('2:00 of 6:36');
  expect(screen.getByRole('slider')).toHaveValue('60');
});

test('is only the button and the position on the full screen', () => {
  renderInApp(
    <PlaybackBar small playback={{ ...playback, playing: true }} place="Bar 2 of 79">
      Speed
    </PlaybackBar>,
  );
  expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
  expect(screen.getByRole('slider', { name: 'Position' })).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Playback' })).toHaveTextContent('');
});

test('says what Play starts from, when something is chosen', () => {
  renderInApp(<PlaybackBar playback={playback} place="Bar 2 of 79" from="From this note" />);
  expect(screen.getByRole('region')).toHaveTextContent('From this noteBar 2 of 79');
  expect(screen.queryByTestId('playback-time')).not.toBeInTheDocument();
});
