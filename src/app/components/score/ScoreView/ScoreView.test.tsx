import { act, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { ScoreView } from './ScoreView';

// The real library needs a canvas and layout, which the end-to-end tests provide.
const sheets = vi.hoisted(() => ({
  made: [] as { options: Record<string, unknown>; zoom: number; xml: string }[],
  broken: false,
}));
vi.mock('opensheetmusicdisplay', () => ({
  OpenSheetMusicDisplay: class {
    zoom = 1;
    xml = '';
    EngravingRules = { LyricsHeight: 0 };
    GraphicSheet = { MeasureList: [] as unknown[] };
    constructor(
      private sheet: HTMLElement,
      readonly options: Record<string, unknown>,
    ) {
      sheets.made.push(this);
    }
    load = async (xml: string) => {
      if (sheets.broken) throw new Error('Cannot draw this');
      this.xml = xml;
    };
    /** Draws a crotchet, a crotchet rest, a grace note and a minim. */
    render() {
      const svg = this.sheet.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
      const note = (start: number, length: number, rest = false, grace = false) => {
        const element = svg.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'g'));
        element.dataset.testid = grace ? 'grace' : `note-${start * 16}`;
        Object.assign(element, { getBBox: () => ({ x: 10, y: 10, width: 10, height: 10 }) });
        element.getBoundingClientRect = () =>
          ({ top: start * 1000, bottom: start * 1000 + 10, left: start * 100, width: 10 }) as DOMRect;
        const sourceNote = {
          isRest: () => rest,
          IsGraceNote: grace,
          getAbsoluteTimestamp: () => ({ RealValue: start }),
          Length: { RealValue: length },
        };
        return { sourceNote, getSVGGElement: () => element };
      };
      const notes = [note(0, 1 / 4), note(1 / 4, 1 / 4, true), note(1 / 2, 1 / 8, false, true), note(1 / 2, 1 / 2)];
      // Words above the music, drawn as text where the library puts them.
      // Each line of them is a text, and words that start at one place are joined, as the library does.
      const drawnWords = [...this.xml.matchAll(/<words[^>]*>([^<]*)<\/words>/g)]
        .map(([, words]) => words)
        .join('|')
        .replace(/\|pizz/, ' pizz')
        .split(/[|\n]/);
      for (const [i, words] of drawnWords.entries()) {
        const text = svg.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'text'));
        text.textContent = words;
        text.getBoundingClientRect = () =>
          ({ top: 200 * i + 60, bottom: 200 * i + 80, left: 50, width: 80 }) as DOMRect;
      }
      this.GraphicSheet.MeasureList = [
        [
          {
            parentSourceMeasure: { AbsoluteTimestamp: { RealValue: 0 }, Duration: { RealValue: 1 } },
            beginInstructionsWidth: 0,
            PositionAndShape: { AbsolutePosition: { x: 0, y: 10 }, Size: { width: 40 } },
            staffEntries: [{ graphicalVoiceEntries: [{ notes }] }],
          },
        ],
        [undefined],
      ];
    }
  },
}));

let resize: (width: number) => Promise<void>;
beforeEach(() => {
  sheets.made = [];
  sheets.broken = false;
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(report: (entries: { contentRect: { width: number } }[]) => void) {
        resize = (width) =>
          act(async () => {
            report([{ contentRect: { width } }]);
            await vi.dynamicImportSettled();
          });
      }
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

test('draws the score once it knows its width', async () => {
  render(<ScoreView musicXml="<xml/>" label="Full score" />);
  expect(sheets.made).toHaveLength(0);
  await resize(800);
  expect(screen.getByRole('img', { name: 'Full score' }).querySelectorAll('svg')).toHaveLength(1);
  expect(sheets.made[0]).toMatchObject({
    xml: '<xml/>',
    zoom: 0.9,
  });
});

test('redraws smaller on a narrow screen, replacing the old score', async () => {
  render(<ScoreView musicXml="<xml/>" label="Full score" />);
  await resize(800);
  await resize(350);
  expect(screen.getByRole('img').querySelectorAll('svg')).toHaveLength(1);
  expect(sheets.made.at(-1)!.zoom).toBe(0.7);
});

test('highlights only the note being played', async () => {
  const at = (position?: number) => <ScoreView musicXml="<xml/>" label="Full score" position={position} />;
  const { container, rerender } = render(at(0 * 240));
  await resize(800);
  const highlighted = () => [...container.querySelectorAll<SVGElement>('[data-current]')].map((n) => n.dataset.testid);
  expect(highlighted()).toEqual(['note-0']);
  expect(container.querySelectorAll('[data-glow]')).toHaveLength(1);
  rerender(at(5 * 240));
  expect(highlighted()).toEqual([]);
  rerender(at(12 * 240));
  expect(highlighted()).toEqual(['note-8']);
  // A grace note is drawn at the time of its note, but is not that note.
  rerender(at(8 * 240));
  expect(highlighted()).toEqual(['note-8']);
  rerender(at(undefined));
  expect(highlighted()).toEqual([]);
  expect(container.querySelectorAll('[data-glow]')).toHaveLength(0);
});

test('marks the beat only while playing', async () => {
  const view = (beat?: number) => <ScoreView musicXml="<xml/>" label="Full score" position={5 * 240} beat={beat} />;
  const { rerender } = render(view());
  await resize(800);
  expect(screen.queryByTestId('beat-marker')).not.toBeInTheDocument();
  rerender(view(960));
  expect(screen.getByTestId('beat-marker')).toHaveAttribute('data-beat', '2');
  rerender(view(480));
  expect(screen.getByTestId('beat-marker')).toHaveAttribute('data-beat', '3');
});

test.each([
  [false, 'smooth'],
  [true, 'auto'],
])('scrolls its own area to the note (reduced motion: %s)', async (matches, behavior) => {
  vi.stubGlobal('matchMedia', () => ({ matches }));
  const at = (position: number) => (
    <div data-score-viewport data-testid="viewport">
      <ScoreView musicXml="<xml/>" label="Full score" position={position} />
    </div>
  );
  const { rerender } = render(at(5 * 240));
  await resize(800);
  const scrollBy = vi.fn();
  Object.assign(screen.getByTestId('viewport'), {
    scrollBy,
    getBoundingClientRect: () => ({ top: 0, bottom: 300, height: 300 }),
  });
  rerender(at(8 * 240));
  expect(scrollBy).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ behavior }));
});

test('shows the place when it is drawn, without following', async () => {
  const at = (openAt: number) => (
    <div data-score-viewport data-testid="viewport">
      <ScoreView musicXml="<xml/>" label="Full score" openAt={openAt} />
    </div>
  );
  const { rerender } = render(at(8 * 240));
  const scrollBy = vi.fn();
  Object.assign(screen.getByTestId('viewport'), {
    scrollBy,
    getBoundingClientRect: () => ({ top: 0, bottom: 300, height: 300 }),
  });
  await resize(800);
  expect(scrollBy).toHaveBeenCalledOnce();
  rerender(at(0));
  expect(scrollBy).toHaveBeenCalledOnce();
});

test('hands over to the crash page when the score cannot be drawn', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  sheets.broken = true;
  const element = <ScoreView musicXml="<xml/>" label="Full score" />;
  render(<RouterProvider router={createMemoryRouter([{ path: '/', element, errorElement: <p>Crashed</p> }])} />);
  await resize(500);
  expect(await screen.findByText('Crashed')).toBeInTheDocument();
});

test('centres music that does not fill the width', async () => {
  render(<ScoreView musicXml="<xml/>" label="Full score" centred />);
  await resize(1000);
  // The measure is 360 pixels wide, at nine tenths of full size.
  const sheet = screen.getByTestId('score-view').firstElementChild as HTMLElement;
  expect(sheet.style.transform).toBe('translateX(320px)');
});

test('puts the title of each movement over its first line, as a heading, in place of the drawn words', async () => {
  const words = (measure: number, title: string) =>
    `<direction placement="above" id="movement-${measure}"><direction-type><words>${title}</words></direction-type></direction>`;
  const xml = `<score-partwise><part><measure>${words(0, 'I. Allegro')}</measure><measure>${words(4, 'II. Andante')}</measure><measure><direction><direction-type><words>dolce</words></direction-type></direction></measure></part></score-partwise>`;
  const { container } = render(<ScoreView musicXml={xml} label="Full score" />);
  await resize(800);
  const headings = screen.getAllByRole('heading', { level: 2 });
  expect(headings.map((h) => h.textContent)).toEqual(['I. Allegro', 'II. Andante']);
  // Each has one row here, where words have no height, but always the space under the heading: at the first row.
  expect(headings.map((h) => h.style.top)).toEqual(['60px', '260px']);
  // The rows that hold the space are taken out. Other words stay.
  const left = [...container.querySelectorAll('svg text')].map((t) => t.textContent);
  expect(left).toEqual(['dolce']);
});

test('shows other words at the start of a movement, which the library joins to the space for the heading', async () => {
  const xml =
    '<direction placement="above" id="movement-0"><direction-type><words>Grave</words></direction-type></direction>' +
    '<direction><direction-type><words>pizz.</words></direction-type></direction>';
  const { container } = render(<ScoreView musicXml={xml} label="Full score" />);
  await resize(800);
  expect(screen.getByRole('heading', { level: 2, name: 'Grave' })).toBeVisible();
  const shown = [...container.querySelectorAll('svg text')];
  expect(shown.map((t) => t.textContent)).toEqual(['pizz.']);
});
