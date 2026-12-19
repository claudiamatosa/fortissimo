import { screen, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { download } from '@/shared/dom/download';
import { sampleOpen } from '@/test/projects';
import { renderInApp } from '@/test/renderInApp';
import { ScoreExports } from './ScoreExports';

vi.mock('@/shared/dom/download', () => ({ download: vi.fn() }));

test('keeps both downloads in a section of their own', async () => {
  const onPrint = vi.fn();
  const { user } = renderInApp(<ScoreExports onPrint={onPrint} />, { open: sampleOpen() });
  const buttons = within(screen.getByRole('region', { name: 'Music' })).getAllByRole('button');
  expect(buttons.map((b) => b.textContent?.trim())).toEqual(['To print PDF', 'For other music apps MusicXML']);
  await user.click(buttons[0]);
  expect(onPrint).toHaveBeenCalledOnce();
});

test('exports fingers and strings for other apps, whatever is shown on the music', async () => {
  const settings = {
    difficulty: 'Expert',
    accompaniment: 'none',
    position: 0,
    fingers: false,
    strings: false,
  } as const;
  const { user } = renderInApp(<ScoreExports onPrint={() => {}} />, { open: sampleOpen({ settings }) });
  await user.click(screen.getByRole('button', { name: 'For other music apps MusicXML' }));
  expect(download).toHaveBeenLastCalledWith('winter-song-expert.musicxml', expect.any(Blob));
  const xml = await vi.mocked(download).mock.lastCall![1].text();
  expect(xml).toContain('<string>3</string>');
  expect(xml).toContain('<fingering>3</fingering>');
});
