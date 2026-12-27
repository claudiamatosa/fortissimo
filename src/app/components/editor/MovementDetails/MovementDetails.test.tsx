import { barStart } from '@claudiamatosa/fortissimo-core/score/bars';
import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { sampleOpen } from '@/test/projects';
import { renderWithEditor } from '@/test/renderWithEditor';
import { MovementDetails } from './MovementDetails';

const { score } = sampleOpen();
const second = score.notes.find((n) => n.start >= barStart(score, 1))!.start;
const withSecond = {
  ...score,
  movements: [
    { measure: 0, title: 'I' },
    { measure: 1, title: 'II' },
  ],
};
const setUp = (over: Parameters<typeof renderWithEditor>[1]) =>
  renderWithEditor((editor) => <MovementDetails editor={editor} />, over);

test('offers to start a movement at the bar of the selected note', async () => {
  const { press, changed } = setUp({ selected: second });
  expect(screen.getByText('A movement starts on a new line, with its name above the music.')).toBeInTheDocument();
  await press('Start a movement here');
  expect(changed()?.movements).toEqual([{ measure: 1 }]);
});

test('names the movement once, when Enter is pressed', async () => {
  const { user, changed } = setUp({ selected: second, score: withSecond });
  const name = screen.getByRole('textbox', { name: 'Name' });
  expect(name).toHaveValue('II');
  await user.clear(name);
  await user.type(name, 'Trio{Enter}');
  expect(changed()?.movements?.[1]).toEqual({ measure: 1, title: 'Trio' });
});

test('names the movement when the box is left, and Esc puts back the name', async () => {
  const { user, changed } = setUp({ selected: second, score: withSecond });
  const name = screen.getByRole('textbox', { name: 'Name' });
  await user.clear(name);
  await user.type(name, 'Scherzo{Escape}');
  expect(name).toHaveValue('II');
  expect(changed()).toBeUndefined();
  await user.clear(name);
  await user.type(name, 'Minuet');
  await user.tab();
  expect(changed()?.movements?.[1]).toEqual({ measure: 1, title: 'Minuet' });
});

test('joins the movement to the one before', async () => {
  const { press, changed } = setUp({ selected: second, score: withSecond });
  await press('Join to the one before');
  expect(changed()?.movements).toEqual([{ measure: 0, title: 'I' }]);
});

test('puts the cursor in the name box when a heading is chosen', async () => {
  renderWithEditor(
    (editor) => (
      <>
        <button type="button" onClick={() => editor.nameMovement(1)}>
          Heading
        </button>
        <MovementDetails editor={editor} />
      </>
    ),
    { score: withSecond },
  );
  await screen.getByRole('button', { name: 'Heading' }).click();
  expect(await screen.findByRole('textbox', { name: 'Name' })).toHaveFocus();
});

test('puts the cursor in the name box once, not each time the section comes back', async () => {
  const { user } = renderWithEditor(
    (editor) => (
      <>
        <button type="button" onClick={() => editor.nameMovement(1)}>
          Heading
        </button>
        <button type="button" onClick={() => editor.select(undefined)}>
          Nothing
        </button>
        <button type="button" onClick={() => editor.select(second)}>
          Again
        </button>
        {editor.item && <MovementDetails editor={editor} />}
      </>
    ),
    { score: withSecond },
  );
  await user.click(screen.getByRole('button', { name: 'Heading' }));
  expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus();
  await user.click(screen.getByRole('button', { name: 'Nothing' }));
  await user.click(screen.getByRole('button', { name: 'Again' }));
  expect(screen.getByRole('textbox', { name: 'Name' })).not.toHaveFocus();
});

test('keeps a name to the length a saved song keeps', () => {
  setUp({ selected: second, score: withSecond });
  expect(screen.getByRole('textbox', { name: 'Name' })).toHaveAttribute('maxlength', '80');
});

test('makes one change for a name that is typed, kept with Enter, and then left', async () => {
  const { user, store } = setUp({ selected: second, score: withSecond });
  const name = screen.getByRole('textbox', { name: 'Name' });
  await user.clear(name);
  await user.type(name, 'Trio{Enter}');
  await user.tab();
  expect(store.changeScore).toHaveBeenCalledTimes(1);
});
