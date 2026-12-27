import { barStart } from '@claudiamatosa/fortissimo-core/score/bars';
import type { Movement } from '@claudiamatosa/fortissimo-core/score/types';
import { screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { sampleOpen } from '@/test/projects';
import { renderInApp } from '@/test/renderInApp';
import { useMovements } from './useMovements';

const open = sampleOpen();
const sixteen = { ...open.score, measures: 16 };
const at = (measure: number) => barStart(sixteen, measure) + 1;

function setUp(movements: Movement[] | undefined, written: number) {
  const goTo = vi.fn();
  const onGo = vi.fn();
  let found: ReturnType<typeof useMovements>;
  function Probe() {
    found = useMovements(written, goTo, onGo);
    return null;
  }
  renderInApp(<Probe />, { open: { ...open, score: { ...sixteen, movements } } });
  return { found: () => found, goTo, onGo };
}

test('names each part, and knows the one that is playing', () => {
  const { found } = setUp(
    [
      { measure: 0, title: 'I' },
      { measure: 8, title: 'II' },
    ],
    at(9),
  );
  expect(found()?.parts).toEqual([
    { measure: 0, label: 'I' },
    { measure: 8, label: 'II' },
  ]);
  expect(found()?.current).toBe(1);
});

test('numbers a movement without a name, and calls the bars before the first one the beginning', () => {
  const { found } = setUp([{ measure: 4, title: 'Allegro' }, { measure: 8 }], 0);
  expect(found()?.parts.map((p) => p.label)).toEqual(['The beginning', 'Allegro', 'Movement 2']);
});

test('goes back to the start of a movement, and from its first bar to the one before', () => {
  const two = [
    { measure: 0, title: 'I' },
    { measure: 8, title: 'II' },
  ];
  const later = setUp(two, at(9));
  later.found()?.previous();
  expect(later.goTo).toHaveBeenCalledWith(barStart(sixteen, 8));
  expect(later.onGo).toHaveBeenCalledWith(8);
  const first = setUp(two, at(8));
  first.found()?.previous();
  expect(first.goTo).toHaveBeenCalledWith(0);
});

test('goes on to the next movement, and not past the last', () => {
  const two = [
    { measure: 0, title: 'I' },
    { measure: 8, title: 'II' },
  ];
  const early = setUp(two, at(2));
  early.found()?.next();
  expect(early.goTo).toHaveBeenCalledWith(barStart(sixteen, 8));
  const last = setUp(two, at(9));
  last.found()?.next();
  expect(last.goTo).not.toHaveBeenCalled();
});

test('is nothing without movements', () => {
  expect(setUp(undefined, 0).found()).toBeUndefined();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
