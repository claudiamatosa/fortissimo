import type { HeadingSpace } from './headingSpace';

const WITH_BREAK = /<note>(?:(?!<\/note>).)*<caesura\/>(?:(?!<\/note>).)*<\/note>/g;
const SIGN =
  '<direction placement="above"><direction-type><words font-weight="bold">//</words></direction-type></direction>';

/** The words of a movement title, with the measure it starts at. The page shows a heading of its own in their place. */
const MOVEMENT_WORDS =
  /<direction[^>]*id="movement-(\d+)"[^>]*><direction-type><words[^>]*>([^<]*)<\/words><\/direction-type><\/direction>/g;
/** The start of the words that hold space for a heading, which are taken out once drawn. */
export const SPACER = 'fortissimo-space';
/** The start of the first row for the movement at a measure, where the heading goes. */
export const firstRow = (measure: number) => `${SPACER}-${measure}-`;

const UNESCAPED: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" };
const unescapeXml = (text: string) => text.replace(/&\w+;/g, (e) => UNESCAPED[e] ?? e);

const above = (words: string) =>
  `<direction placement="above"><direction-type><words>${words}</words></direction-type></direction>`;

/** The titles of the movements, with the measures they start at. */
export const titlesIn = (musicXml: string) =>
  [...musicXml.matchAll(MOVEMENT_WORDS)].map(([, measure, title]) => ({
    measure: Number(measure),
    title: unescapeXml(title),
  }));

/** The drawing library leaves out breaks, so they are added as words. Exports keep the real symbol. */
const withBreaks = (musicXml: string) => musicXml.replace(WITH_BREAK, (note) => note + SIGN);

/**
 * For paper, where the library draws the titles of movements, each with an empty row under it. A letter of a title is
 * about as wide as one and a half hyphens. `clearSpace` empties the rows once they are drawn.
 */
export const drawable = (musicXml: string) =>
  withBreaks(musicXml).replace(MOVEMENT_WORDS, (direction, _, title: string) =>
    direction.replace('</words>', `\n${SPACER.padEnd(Math.ceil(title.length * 1.5), '-')}</words>`),
  );

/** Rows that hold space, at the start of a text. */
const ROW = new RegExp(`^${SPACER}[-\\d]*\\s*`);

/**
 * Takes the words that hold space out of what was drawn. The library adds other words at the start of a movement,
 * such as "pizz.", to the last row, and those stay.
 */
export function clearSpace(drawn: ParentNode) {
  for (const text of drawn.querySelectorAll('text')) {
    const words = text.textContent ?? '';
    if (!words.startsWith(SPACER)) continue;
    const others = words.replace(ROW, '');
    if (others) text.textContent = others;
    else text.remove();
  }
}

/**
 * The same for the page, where headings take the place of the movement titles. Each title becomes rows of words
 * that hold the space for the heading. They are lines of one text, because the library puts separate words that start
 * at the same place side by side.
 */
export const drawableUnder = (musicXml: string, spaceFor: (title: string) => HeadingSpace) =>
  withBreaks(musicXml).replace(MOVEMENT_WORDS, (_, measure, title) => {
    const { rows, letters } = spaceFor(unescapeXml(title));
    const row = (start: string) => start.padEnd(letters, '-');
    return above([row(firstRow(measure)), ...Array(rows - 1).fill(row(SPACER))].join('\n'));
  });
