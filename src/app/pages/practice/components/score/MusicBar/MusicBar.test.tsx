import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { type BarWords, MusicBar } from './MusicBar';

const words: BarWords = {
  measure: 2,
  heading: 'Bar 3',
  start: ['Start repeat'],
  lines: [
    {
      violin: 1,
      name: 'Violin 1',
      items: [
        { start: 7680, end: 8640, isNote: true, label: 'A4, crotchet, open string on the A string, beat 1' },
        { start: 8640, end: 11520, isNote: false, label: 'dotted minim rest, beat 2' },
      ],
    },
  ],
  end: ['End repeat'],
};

test('draws a bar from its words alone, without the open song', () => {
  render(<MusicBar words={words} named={false} onChoose={() => {}} />);
  const bar = screen.getByRole('heading', { level: 3, name: 'Bar 3' }).parentElement!;
  expect(
    within(bar)
      .getAllByRole('button')
      .map((b) => b.textContent),
  ).toEqual(['A4, crotchet, open string on the A string, beat 1', 'dotted minim rest, beat 2']);
  expect(bar).toHaveTextContent(/^Bar 3Start repeat.*End repeat$/);
});

test('marks the note that sounds, and says which was pressed', async () => {
  const onChoose = vi.fn();
  render(<MusicBar words={words} position={8000} named onChoose={onChoose} />);
  expect(screen.getByRole('list', { name: 'Violin 1' })).toBeInTheDocument();
  const [note, rest] = screen.getAllByRole('button');
  expect(note).toHaveAttribute('aria-current', 'true');
  expect(rest).not.toHaveAttribute('aria-current');
  await userEvent.click(rest!);
  expect(onChoose).toHaveBeenCalledWith(8640, 1);
});

test('is not a landmark, so a screen reader announces only its heading', () => {
  render(<MusicBar words={words} named={false} onChoose={() => {}} />);
  expect(screen.queryByRole('region')).not.toBeInTheDocument();
});
