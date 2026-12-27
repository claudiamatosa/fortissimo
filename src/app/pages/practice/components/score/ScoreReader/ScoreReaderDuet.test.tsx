import type { Violin } from '@claudiamatosa/fortissimo-core/score/types';
import { screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { duetOpen } from '@/test/projects';
import { renderInApp } from '@/test/renderInApp';
import { ScoreReader } from './ScoreReader';

const played = vi.hoisted(() => [] as number[]);
vi.mock('@/logic/audio/noteSound', () => ({
  NoteSound: class {
    play(midi: number) {
      played.push(midi);
    }
    close() {}
  },
}));
// Pressing the staff of the other violin, which needs the drawn score's layout, stands in as a button.
vi.mock('@/app/components/score/ScoreView/ScoreView', () => ({
  ScoreView: ({ onChoose }: { onChoose: (start: number, violin?: Violin) => void }) => (
    <button type="button" onClick={() => onChoose(0, 2)}>
      Second staff
    </button>
  ),
}));

test('plays the note of the violin whose staff was pressed', async () => {
  const onChoose = vi.fn();
  const { user } = renderInApp(<ScoreReader position={0} onChoose={onChoose} />, { open: duetOpen() });
  await user.click(screen.getByRole('button', { name: 'Second staff' }));
  expect(played).toEqual([60]);
  expect(onChoose).toHaveBeenCalledWith(0);
});
