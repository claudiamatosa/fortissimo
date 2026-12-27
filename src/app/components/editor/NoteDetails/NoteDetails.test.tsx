import { fingerings } from '@claudiamatosa/fortissimo-core/score/strings';
import type { Finger } from '@claudiamatosa/fortissimo-core/score/types';
import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { sampleOpen, withTriplet } from '@/test/projects';
import { renderWithEditor } from '@/test/renderWithEditor';
import { NoteDetails } from './NoteDetails';

const setUp = (over: Parameters<typeof renderWithEditor>[1]) =>
  renderWithEditor(
    (editor) =>
      editor.item && (
        <NoteDetails
          editor={editor}
          item={editor.item}
          played={fingerings(over?.score ?? sampleOpen().score).get(editor.item.start)}
        />
      ),
    over,
  );

/** The sample song starts G4 A4, at 0 and 960. */
function withFinger(start: number, finger: Finger) {
  const { score } = sampleOpen();
  return { ...score, notes: score.notes.map((n) => (n.start === start ? { ...n, finger } : n)) };
}

test.each([
  ['Lower', { midi: 67 }],
  ['Longer', { length: 1440 }],
  ['Later', { start: 1440 }],
  ['Next finger', { finger: 1 }],
])('%s changes the note', async (name, expected) => {
  const { press, changed } = setUp({ selected: 960 });
  await press(name);
  expect(changed()!.notes).toContainEqual(expect.objectContaining(expected));
});

test.each([
  ['a note that is an open string', 960, 1, 0],
  ['any other note', 0, 2, 1],
])('goes down through the fingers of %s', async (_, selected, finger, expected) => {
  const { press, changed } = setUp({ selected, score: withFinger(selected, finger as Finger) });
  await press('Previous finger');
  expect(changed()!.notes.find((n) => n.start === selected)!.finger).toBe(expected);
});

test.each([
  ['Previous finger', 0, 1],
  ['Previous finger', 960, 0],
  ['Next finger', 0, 4],
])('has no %s for the note at %i with finger %i', (name, selected, finger) => {
  setUp({ selected, score: withFinger(selected, finger as Finger) });
  expect(screen.getByRole('button', { name })).toBeDisabled();
});

test('offers to write a note over a rest', () => {
  const { score } = sampleOpen();
  setUp({ selected: 0, score: { ...score, notes: score.notes.slice(1) } });
  expect(screen.getByRole('heading', { name: 'Rest' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Add note' })).toBeInTheDocument();
  expect(screen.queryByText('Pitch')).not.toBeInTheDocument();
});

test('keeps the place and length of a note in a triplet, until the triplet is removed', async () => {
  const { press, changed } = setUp({ selected: 6080, ...withTriplet() });
  expect(
    screen.getByText(
      'This note is part of a triplet, so its length stays as written. If the triplet was read wrongly, you can remove it.',
    ),
  ).toBeInTheDocument();
  for (const name of ['Earlier', 'Later', 'Shorter', 'Longer'])
    expect(screen.getByRole('button', { name })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Higher' })).toBeEnabled();
  expect(screen.getByText('Quaver')).toBeInTheDocument();
  await press('Remove triplet');
  expect(changed()!.tuplets ?? []).toEqual([]);
});
