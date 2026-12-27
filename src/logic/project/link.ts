/** Longer than any address people would type or paste, and short enough to keep in a file. */
export const LONGEST_LINK = 2000;

/**
 * The address of a page, as typed or pasted: "imslp.org/wiki/…" gets https:// in front. Only web pages are links, so
 * nothing else can be opened from the page. `undefined` for anything else, and `''` for nothing at all.
 */
export function readLink(typed: string): string | undefined {
  const text = typed.trim();
  if (!text) return '';
  if (text.length > LONGEST_LINK || /\s/.test(text)) return undefined;
  const withScheme = /^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`;
  try {
    const url = new URL(withScheme);
    const isWeb = url.protocol === 'https:' || url.protocol === 'http:';
    // A name with a dot, as every site on the internet has. "https://song" is more likely to be a slip.
    return isWeb && url.hostname.includes('.') && !url.username && !url.password ? url.href : undefined;
  } catch {
    return undefined;
  }
}

/** Whether a link from a file is one that could have been typed here. */
export const isLink = (value: unknown): value is string =>
  typeof value === 'string' && value !== '' && readLink(value) === value;
