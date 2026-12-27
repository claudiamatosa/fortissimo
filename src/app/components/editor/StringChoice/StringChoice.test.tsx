import { fingerings } from '@claudiamatosa/fortissimo-core/score/strings';
import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { sampleOpen } from '@/test/projects';
import { renderWithEditor } from '@/test/renderWithEditor';
import { StringChoice } from './StringChoice';

/** The A in the first measure. */
const A = 960;
const setUp = (string?: 'D') => {
  const open = sampleOpen();
  const score = { ...open.score, notes: open.score.notes.map((n) => (n.start === A && string ? { ...n, string } : n)) };
  return renderWithEditor(
    (editor) =>
      editor.note && (
        <StringChoice editor={editor} note={editor.note} played={fingerings(score).get(editor.note.start)!} />
      ),
    { selected: A, score },
  );
};
const strings = (score: ReturnType<ReturnType<typeof setUp>['changed']>) =>
  score!.notes.filter((n) => n.midi === 69).map((n) => n.string);

test('lists every string with the finger, and chooses another', async () => {
  const { user, changed } = setUp();
  expect(screen.getByRole('region', { name: 'String and finger' })).toBeInTheDocument();
  expect(screen.getAllByRole('radio').map((r) => r.parentElement!.textContent)).toEqual([
    'A stringopen',
    'D stringfinger 4',
    'G stringfinger 4, high',
  ]);
  expect(screen.getByRole('radio', { name: /A string/ })).toBeChecked();
  await user.click(screen.getByRole('radio', { name: /D string/ }));
  expect(strings(changed())).toEqual(['D', ...new Array(7).fill(undefined)]);
});

test('chooses for later notes too, once that is switched on', async () => {
  const { user, changed } = setUp();
  await user.click(screen.getByRole('switch', { name: 'The next A too' }));
  // There is nothing to copy to them yet.
  expect(changed()).toBeUndefined();
  await user.click(screen.getByRole('radio', { name: /D string/ }));
  expect(strings(changed())).toEqual(new Array(8).fill('D'));
});

test('copies a string that was already chosen', async () => {
  const { user, changed } = setUp('D');
  await user.click(screen.getByRole('switch', { name: 'The next A too' }));
  expect(strings(changed())).toEqual(new Array(8).fill('D'));
});
