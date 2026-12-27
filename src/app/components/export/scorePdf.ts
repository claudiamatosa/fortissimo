import type { PencilMark } from '@claudiamatosa/fortissimo-core/score/marks';
import type { jsPDF } from 'jspdf';
import { clearSpace, drawable } from '@/app/components/score/ScoreView/drawable';
import { rowsOn, typeOn, writeOn } from './pencilOnPaper';

const A4 = { width: 210, height: 297 };

/** The PDF library takes sizes in points, such as that of the tempo, as 0. */
function inPixels(page: SVGElement) {
  for (const text of page.querySelectorAll('[font-size$="pt"]'))
    text.setAttribute('font-size', `${(Number.parseFloat(text.getAttribute('font-size')!) * 4) / 3}px`);
}

/** The string to play on is quieter than the notes, as on the page. */
function quieten(page: SVGElement) {
  const gray = getComputedStyle(document.documentElement).getPropertyValue('--text-secondary').trim();
  if (gray) for (const text of page.querySelectorAll('[class~="osmd-lyrics"] text')) text.setAttribute('fill', gray);
}

/** In points. */
const CREDIT_SIZE = 7;
/** Small, in the margin at the end of the page, in as many lines as it needs. */
function writeCredit(pdf: jsPDF, credit: string) {
  pdf.setFontSize(CREDIT_SIZE);
  const lines: string[] = pdf.splitTextToSize(credit, A4.width - 30);
  pdf.text(lines, A4.width / 2, A4.height - 4 - (lines.length - 1) * 3, { align: 'center' });
}

/** `credit` says where the music comes from, under the last line of it. */
export async function scorePdf(musicXml: string, marks: PencilMark[] = [], credit?: string): Promise<Blob> {
  const [{ OpenSheetMusicDisplay }, { jsPDF }] = await Promise.all([
    import('opensheetmusicdisplay'),
    import('jspdf'),
    import('svg2pdf.js'),
  ]);
  const sheet = document.createElement('div');
  Object.assign(sheet.style, { position: 'absolute', left: '-10000px', width: '900px' });
  document.body.append(sheet);
  try {
    const osmd = new OpenSheetMusicDisplay(sheet, {
      autoResize: false,
      autoBeam: true,
      // Each movement starts on a new line, under its title, as the score says.
      newSystemFromXML: true,
      drawMeasureNumbersOnlyAtSystemStart: true,
      backend: 'svg',
      drawPartNames: false,
      pageFormat: 'A4_P',
      pageBackgroundColor: '#FFFFFF',
    });
    await osmd.load(drawable(musicXml));
    osmd.zoom = 0.8;
    osmd.render();
    const pdf = new jsPDF({ format: 'a4', unit: 'mm' });
    for (const [i, page] of [...sheet.querySelectorAll('svg')].entries()) {
      if (i) pdf.addPage();
      clearSpace(page);
      inPixels(page);
      quieten(page);
      const words = marks.length ? writeOn(page, marks, rowsOn(osmd.GraphicSheet.MusicPages[i])) : [];
      await pdf.svg(page, { x: 0, y: 0, ...A4 });
      for (const typed of words) await typeOn(pdf, typed, A4.width / page.viewBox.baseVal.width);
    }
    if (credit) writeCredit(pdf, credit);
    return pdf.output('blob');
  } finally {
    sheet.remove();
  }
}
