import { beforeEach, expect, test, vi } from 'vitest';
import { scorePdf } from './scorePdf';

const pdf = vi.hoisted(() => ({
  addPage: vi.fn(),
  svg: vi.fn(),
  text: vi.fn(),
  setFontSize: vi.fn(),
  splitTextToSize: vi.fn((text: string) => [text]),
  output: vi.fn(() => 'the pdf'),
}));
const sheet = vi.hoisted(() => ({ load: vi.fn() }));
vi.mock('svg2pdf.js', () => ({}));
vi.mock('jspdf', () => ({
  jsPDF: function JsPdf() {
    return pdf;
  },
}));
vi.mock('opensheetmusicdisplay', () => ({
  OpenSheetMusicDisplay: class {
    zoom = 1;
    load = sheet.load;
    constructor(private host: HTMLElement) {}
    render() {
      this.host.innerHTML =
        '<svg><text font-size="15pt">= 120</text><text font-size="15px">3</text><g class="osmd-lyrics"><text>D</text></g></svg><svg></svg>';
    }
  },
}));

beforeEach(() => {
  vi.clearAllMocks();
  sheet.load.mockReset();
});

test('puts each page of the score on its own page', async () => {
  expect(await scorePdf('<xml/>')).toBe('the pdf');
  expect(sheet.load).toHaveBeenCalledWith('<xml/>');
  expect(pdf.svg).toHaveBeenCalledTimes(2);
  expect(pdf.addPage).toHaveBeenCalledTimes(1);
  expect(document.body).toBeEmptyDOMElement();
});

test('gives every text a size that the PDF library can read', async () => {
  await scorePdf('<xml/>');
  const page = pdf.svg.mock.calls[0][0] as SVGElement;
  expect([...page.querySelectorAll('text')].map((t) => t.getAttribute('font-size'))).toEqual(['20px', '15px', null]);
});

test('prints strings in gray', async () => {
  document.documentElement.style.setProperty('--text-secondary', '#445555');
  await scorePdf('<xml/>');
  const page = pdf.svg.mock.calls[0][0] as SVGElement;
  expect([...page.querySelectorAll('text')].map((t) => t.getAttribute('fill'))).toEqual([null, null, '#445555']);
  document.documentElement.removeAttribute('style');
});

test('cleans up after a failure', async () => {
  sheet.load.mockRejectedValue(new Error('bad score'));
  await expect(scorePdf('<xml/>')).rejects.toThrow('bad score');
  expect(document.body).toBeEmptyDOMElement();
});

test('writes the credit once, at the end of the last page', async () => {
  await scorePdf('<xml/>', [], 'Music by L. van Beethoven.');
  expect(pdf.text).toHaveBeenCalledExactlyOnceWith(['Music by L. van Beethoven.'], 105, expect.any(Number), {
    align: 'center',
  });
  expect(pdf.text.mock.invocationCallOrder[0]).toBeGreaterThan(pdf.svg.mock.invocationCallOrder[1]);
  vi.clearAllMocks();
  await scorePdf('<xml/>');
  expect(pdf.text).not.toHaveBeenCalled();
});
