import { wordsOnPages } from '@claudiamatosa/fortissimo-core/sheet/recognise';
import type { PageLayout, Strip } from '@claudiamatosa/fortissimo-core/sheet/types';
import { EngineError, type FailureReason } from '@/logic/engine/types';
import movements from '../../../e2e/fixtures/movements.musicxml?raw';
import odeToJoy from '../../../e2e/fixtures/ode-to-joy.musicxml?raw';
import { readStripsInBrowser } from './textRecognition';
import type { SheetReader } from './types';

const FAILURES: Record<string, FailureReason> = {
  'no-music': 'no-music',
  unreadable: 'unreadable',
  'too-large': 'too-large',
  download: 'reading-download',
};

/** Where the music and words of the piece in movements are, as homr-web would give them for a typeset PDF. */
const MOVEMENTS_LAYOUT: PageLayout[] = [
  {
    file: 1,
    page: 1,
    lines: [
      { measure: 0, top: 0.2, bottom: 0.24, left: 0.1, right: 0.9 },
      { measure: 4, top: 0.4, bottom: 0.44, left: 0.1, right: 0.9 },
    ],
    text: [
      { text: 'Sonatina', left: 0.4, top: 0.05, width: 0.2, height: 0.03 },
      { text: 'Anon.', left: 0.8, top: 0.1, width: 0.08, height: 0.014 },
    ],
  },
];

/** A strip of a picture, as homr-web cuts it out, with words printed in it: [text, left, size, right-aligned]. */
function printed(measure: number, top: number, bottom: number, words: [string, number, number][]): Strip {
  const width = 1600;
  const height = Math.round((bottom - top) * 2260);
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d')!;
  context.fillStyle = 'white';
  context.fillRect(0, 0, width, height);
  context.fillStyle = 'black';
  words.forEach(([text, left, size], i) => {
    context.font = `${size}px serif`;
    context.fillText(text, left * width, ((i + 1) * height) / (words.length + 1));
  });
  const { data } = context.getImageData(0, 0, width, height);
  return { measure, top, bottom, width, height, data };
}

/** Pictures of the piece in movements: no words, only strips above the first line and the indented second one. */
const scannedLayout = (): PageLayout[] => [
  {
    file: 1,
    page: 1,
    lines: [
      { measure: 0, top: 0.3, bottom: 0.34, left: 0.05, right: 0.95 },
      { measure: 4, top: 0.6, bottom: 0.64, left: 0.12, right: 0.95 },
    ],
    text: [],
    strips: [
      printed(0, 0, 0.3, [
        ['Sonatina', 0.4, 72],
        ['Anon.', 0.8, 40],
        ['Allegro', 0.06, 44],
      ]),
      printed(4, 0.34, 0.6, [['Andante', 0.13, 44]]),
    ],
  },
];

/**
 * Stands in for homr-web in end-to-end tests, which use ?sheet= to choose an outcome: ok, hard, slow, movements,
 * scanned-movements or a failure. Only the e2e build includes it.
 */
export const e2eSheetReader: SheetReader = {
  async read(files, onUpdate, signal) {
    const scenario = new URLSearchParams(location.search).get('sheet') ?? 'ok';
    const pause = scenario === 'slow' ? 250 : 5;
    const step = async () => {
      await new Promise((resolve) => setTimeout(resolve, pause));
      signal.throwIfAborted();
    };
    for (const done of [0, 50, 100]) {
      onUpdate({ step: 'tools', done: done * 1e6, total: 100e6 });
      await step();
    }
    if (scenario === 'download') throw new EngineError('reading-download');
    if (FAILURES[scenario]) throw new EngineError(FAILURES[scenario]);
    const pages = Math.max(2, files.length);
    // As homr-web does: reading starts without a total, and a page is reported once it is read.
    onUpdate({ step: 'pages', done: 0, total: 0 });
    for (let done = 1; done <= pages; done++) {
      await step();
      onUpdate({ step: 'pages', done, total: pages });
    }
    await step();
    // As homr-web reads it: without the title and composer, which are printed above the music instead.
    const unnamed = movements.replace(/<work>.*?<\/work>/, '').replace(/<identification>.*?<\/identification>/, '');
    if (scenario === 'movements') return { musicXml: unnamed, hardToRead: false, layout: MOVEMENTS_LAYOUT };
    if (scenario === 'scanned-movements') {
      // A picture has no words in its music either: the headings come from text recognition, which really runs.
      const bare = unnamed.replace(/<direction placement="above"><direction-type><words[\s\S]*?<\/direction>/g, '');
      const layout = await wordsOnPages(scannedLayout(), readStripsInBrowser, signal);
      return { musicXml: bare, hardToRead: false, layout };
    }
    return { musicXml: odeToJoy, hardToRead: scenario === 'hard' };
  },
};
