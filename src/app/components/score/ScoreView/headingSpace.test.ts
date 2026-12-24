import { afterEach, expect, test, vi } from 'vitest';
import { measureHeading, spaceFor } from './headingSpace';

afterEach(() => vi.restoreAllMocks());

test('leaves room for a heading of one line and the space under it', () => {
  expect(spaceFor({ width: 120, height: 30 }, 1).rows).toBe(3);
});

test('leaves more rows where the heading wraps, or the music is drawn smaller', () => {
  expect(spaceFor({ width: 300, height: 52 }, 0.7).rows).toBe(5);
  expect(spaceFor({ width: 120, height: 30 }, 0.45).rows).toBe(6);
});

test('makes the rows as wide as the heading, so that notes under the end of it move down too', () => {
  expect(spaceFor({ width: 330, height: 30 }, 1).letters).toBe(50);
  expect(spaceFor({ width: 330, height: 30 }, 0.5).letters).toBe(100);
});

test('measures a heading in the room there is, and takes the words away again', () => {
  const host = document.body.appendChild(document.createElement('div'));
  const measured = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const { maxWidth, font } = (this as HTMLElement).style;
    expect([this.textContent, maxWidth, font]).toEqual(['II. Andante', '300px', 'var(--type-heading-panel)']);
    return { width: 120, height: 30 } as DOMRect;
  });
  vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: false } as MediaQueryList);
  expect(measureHeading('II. Andante', host, 300)).toEqual({ width: 120, height: 30 });
  expect(measured).toHaveBeenCalledOnce();
  expect(host.childElementCount).toBe(0);
});
