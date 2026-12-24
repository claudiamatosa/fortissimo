import { expect, test } from 'vitest';
import { clearSpace, drawable, drawableUnder, firstRow, SPACER, titlesIn } from './drawable';

test('adds a sign after each note with a break, and nowhere else', () => {
  const plain = '<note><rest/></note>';
  const broken = '<note><notations><articulations><caesura/></articulations></notations></note>';
  const result = drawable(plain + broken + plain);
  expect(result.match(/\/\/<\/words>/g)).toHaveLength(1);
  expect(result.startsWith(`${plain + broken}<direction`)).toBe(true);
  expect(result.endsWith(plain)).toBe(true);
  expect(drawable(plain)).toBe(plain);
});

const title = (measure: number, words: string) =>
  `<direction placement="above" id="movement-${measure}"><direction-type><words font-size="14">${words}</words></direction-type></direction>`;

test('finds the titles of movements, as people read them', () => {
  expect(titlesIn(`${title(0, 'Air &amp; Gigue')}<note/>${title(12, 'II')}`)).toEqual([
    { measure: 0, title: 'Air & Gigue' },
    { measure: 12, title: 'II' },
  ]);
});

test('puts rows of words that hold space in place of each movement title, and leaves other words', () => {
  const dolce = '<direction><direction-type><words>dolce</words></direction-type></direction>';
  const asked: string[] = [];
  const drawn = drawableUnder(title(4, 'Air &amp; Gigue') + dolce, (words) => {
    asked.push(words);
    return { rows: 3, letters: 22 };
  });
  expect(asked).toEqual(['Air & Gigue']);
  expect(drawn).toContain(`<words>${firstRow(4)}---\n${SPACER}------\n${SPACER}------</words>`);
  expect(drawn).not.toContain('Gigue');
  expect(drawn.endsWith(dolce)).toBe(true);
});

test('keeps the titles on paper, each with a row under it', () => {
  const drawn = drawable(title(4, 'Menuetto and Trio'));
  expect(drawn).toBe(title(4, `Menuetto and Trio\n${SPACER}----------`));
});

test('takes the words that hold space out of what was drawn, and leaves the words joined to them', () => {
  const drawn = document.createElement('div');
  drawn.innerHTML = `<svg>${['II', firstRow(4), `${SPACER}---`, `${SPACER}--- pizz.`, 'dolce'].map((words) => `<text>${words}</text>`).join('')}</svg>`;
  clearSpace(drawn);
  expect([...drawn.querySelectorAll('text')].map((text) => text.textContent)).toEqual(['II', 'pizz.', 'dolce']);
});
