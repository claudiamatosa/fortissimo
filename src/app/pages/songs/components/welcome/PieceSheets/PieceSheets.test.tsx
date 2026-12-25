import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { layOut } from '@/app/components/score/ScoreExcerpt/layOut';
import { alternating, PIECES, type Piece } from '@/core/pieces/catalogue';
import { summaryOf } from '@/core/pieces/summaries';
import { renderInApp } from '@/test/renderInApp';
import { PieceSheets } from './PieceSheets';

/** Twelve, as the catalogue has in the end, whatever it has now. */
const twelve: Piece[] = Array.from({ length: 12 }, (_, i) => ({
  ...PIECES[i % PIECES.length],
  id: PIECES[i % PIECES.length].id,
  title: `Piece ${i + 1}`,
  level: (['beginner', 'intermediate', 'advanced'] as const)[Math.floor(i / 4)],
}));

const SHEET = 252;
const PITCH = 268;
/** jsdom has no layout: sheets in a row 1,000 wide. */
function withLayout() {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000);
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(SHEET);
  vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(12 * PITCH);
  vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (this: HTMLElement) {
    return this.parentElement ? [...this.parentElement.children].indexOf(this) * PITCH : 0;
  });
}
afterEach(() => void vi.restoreAllMocks());

const row = () => screen.getByRole('list');
const sheets = () => within(row()).getAllByRole('button');
const arrow = (name: 'Earlier pieces' | 'Later pieces') => screen.getByRole('button', { name });

test('has a sheet for each piece, one level after another, named with level, title and composer', async () => {
  const onChoose = vi.fn();
  const { user } = renderInApp(<PieceSheets pieces={PIECES} onChoose={onChoose} />);
  const inTurn = alternating(PIECES);
  expect(sheets()).toHaveLength(PIECES.length);
  for (const [i, sheet] of sheets().entries()) {
    const { title, composer, level } = inTurn[i];
    expect(sheet).toHaveAccessibleName(new RegExp(`^${level} ${title},? ${composer}$`, 'i'));
  }
  await user.click(sheets()[1]);
  expect(onChoose).toHaveBeenCalledExactlyOnceWith(inTurn[1].id);
});

test('starts with the piece in the middle centred, at once and without taking the focus', () => {
  withLayout();
  renderInApp(<PieceSheets pieces={twelve} onChoose={() => {}} />);
  // The seventh of twelve.
  expect(row().scrollLeft).toBe(6 * PITCH + SHEET / 2 - 500);
  expect(document.body).toHaveFocus();
  expect(arrow('Earlier pieces')).toBeEnabled();
  expect(arrow('Later pieces')).toBeEnabled();
});

test('has nothing earlier at the start and nothing later at the end', () => {
  withLayout();
  renderInApp(<PieceSheets pieces={twelve} onChoose={() => {}} />);
  row().scrollLeft = 0;
  fireEvent.scroll(row());
  expect(arrow('Earlier pieces')).toBeDisabled();
  expect(arrow('Later pieces')).toBeEnabled();
  row().scrollLeft = 12 * PITCH - 1000;
  fireEvent.scroll(row());
  expect(arrow('Earlier pieces')).toBeEnabled();
  expect(arrow('Later pieces')).toBeDisabled();
});

test('moves by one sheet with an arrow, smoothly unless less motion is asked for', async () => {
  withLayout();
  const scrollBy = vi.fn();
  Element.prototype.scrollBy = scrollBy;
  const { user } = renderInApp(<PieceSheets pieces={twelve} onChoose={() => {}} />);
  await user.click(arrow('Later pieces'));
  expect(scrollBy).toHaveBeenLastCalledWith({ left: PITCH, behavior: 'smooth' });
  vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
  await user.click(arrow('Earlier pieces'));
  expect(scrollBy).toHaveBeenLastCalledWith({ left: -PITCH, behavior: 'auto' });
});

test('a drag with the mouse moves the row and doesn’t choose the sheet under it', () => {
  withLayout();
  const scrollBy = vi.fn();
  Element.prototype.scrollBy = scrollBy;
  const onChoose = vi.fn();
  renderInApp(<PieceSheets pieces={twelve} onChoose={onChoose} />);
  const sheet = sheets()[6];
  fireEvent.pointerDown(sheet, { clientX: 300 });
  fireEvent.pointerUp(sheet, { clientX: 200 });
  fireEvent.click(sheet);
  expect(onChoose).not.toHaveBeenCalled();
  expect(scrollBy).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ left: PITCH }));
  // The next press is a press again.
  fireEvent.pointerDown(sheet, { clientX: 300 });
  fireEvent.pointerUp(sheet, { clientX: 301 });
  fireEvent.click(sheet);
  expect(onChoose).toHaveBeenCalledOnce();
});

test('says that a piece is opening', () => {
  renderInApp(<PieceSheets pieces={PIECES} choosing={PIECES[0].id} onChoose={() => {}} />);
  expect(screen.getByRole('button', { name: new RegExp(PIECES[0].title) })).toHaveAttribute('aria-busy', 'true');
  expect(screen.getByRole('status')).toHaveTextContent('Opening your song…');
});

test.each(PIECES)('the first line of $title fills the stave', ({ id }) => {
  const [first] = layOut(summaryOf(id).score, 2);
  expect(first.bars.at(-1)).toBe(1);
  // No gap at the end wider than a long note leaves.
  expect(first.notes.at(-1)!.x).toBeGreaterThan(0.7);
});
