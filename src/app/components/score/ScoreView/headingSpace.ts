/** The space to leave for the heading of a movement, as rows of hidden words. */
export interface HeadingSpace {
  rows: number;
  /** How long each row is, in hyphens. */
  letters: number;
}

/** The height of a row of words and the width of a hyphen in them, as the library draws them at full size. */
const ROW = 20;
const HYPHEN = 6.6;
/** The least space between a heading and the highest note under it, in pixels. */
const GAP = 16;

/**
 * Headings keep their size while the music is drawn larger or smaller, and wrap where there is little room, so the
 * space for them comes from how they look on the page.
 */
export function spaceFor(heading: { width: number; height: number }, size: number): HeadingSpace {
  return {
    rows: Math.ceil((heading.height + GAP) / (ROW * size)),
    letters: Math.ceil(heading.width / (HYPHEN * size)),
  };
}

/** Measures a heading as MovementHeading shows it, in the space from the start of the music to the edge of the page. */
export function measureHeading(title: string, host: HTMLElement, room: number) {
  const words = host.appendChild(document.createElement('div'));
  words.textContent = title;
  const isSmall = window.matchMedia('(max-width: 419px)').matches;
  Object.assign(words.style, {
    position: 'absolute',
    visibility: 'hidden',
    width: 'max-content',
    maxWidth: `${room}px`,
    font: `var(--type-heading-${isSmall ? 'item' : 'panel'})`,
  });
  const { width, height } = words.getBoundingClientRect();
  words.remove();
  return { width, height };
}
