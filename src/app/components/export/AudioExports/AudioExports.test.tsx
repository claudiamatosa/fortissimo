import { screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { download } from '@/shared/dom/download';
import { sampleOpen } from '@/test/projects';
import { renderInApp } from '@/test/renderInApp';
import { AudioExports } from './AudioExports';

vi.mock('@/shared/dom/download', () => ({ download: vi.fn() }));

test.each([
  ['Backing WAV', 'winter-song-backing.wav'],
  ['Backing and metronome WAV', 'winter-song-backing-metronome.wav'],
  ['Metronome only WAV', 'winter-song-metronome.wav'],
])('%s saves %s', async (name, file) => {
  const { user } = renderInApp(<AudioExports />, { open: sampleOpen() });
  await user.click(screen.getByRole('button', { name }));
  expect(download).toHaveBeenLastCalledWith(file, expect.objectContaining({ type: 'audio/wav' }));
});
