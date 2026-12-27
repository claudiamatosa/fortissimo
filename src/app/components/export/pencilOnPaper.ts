import {
  type DrawnMark,
  drawMark,
  type PencilColour,
  type PencilMark,
  pathOf,
  type StaffRow,
} from '@claudiamatosa/fortissimo-core/score/marks';
import { WHOLE } from '@claudiamatosa/fortissimo-core/score/ticks';
import { forViolin } from '@claudiamatosa/fortissimo-core/score/violins';
import type { jsPDF } from 'jspdf';
import type { GraphicalMusicPage } from 'opensheetmusicdisplay';

/** What a staff line gap of the library is in its drawing. */
const GAP = 10;
/** Dots in typed words for each unit of the drawing, so that they are sharp on paper. */
const SHARP = 4;

/** Lines of music on a page for a PDF, in the units of its drawing. */
export function rowsOn(page: Pick<GraphicalMusicPage, 'MusicSystems' | 'PositionAndShape'>): StaffRow[] {
  const origin = page.PositionAndShape.AbsolutePosition;
  const across = (x: number) => (x - origin.x) * GAP;
  const down = (y: number) => (y - origin.y) * GAP;
  return page.MusicSystems.flatMap(({ StaffLines }) =>
    // The second staff is of the second violin.
    StaffLines.flatMap((staff, i) => {
      const measures = staff.Measures;
      if (!measures.length) return [];
      const [first, last] = [measures[0], measures.at(-1)!];
      const timeOf = ({ parentSourceMeasure: source }: typeof first) =>
        Math.round(source.AbsoluteTimestamp.RealValue * WHOLE);
      const end = last.PositionAndShape;
      const notes = measures.flatMap((measure) =>
        measure.staffEntries.flatMap((entry) => {
          const note = entry.graphicalVoiceEntries
            .flatMap((voice) => voice.notes)
            .find(({ sourceNote }) => !sourceNote.IsGraceNote);
          if (!note) return [];
          const { x, y } = note.PositionAndShape.AbsolutePosition;
          const start = Math.round(note.sourceNote.getAbsoluteTimestamp().RealValue * WHOLE);
          return [{ start, x: across(x), y: down(y) }];
        }),
      );
      return [
        forViolin<StaffRow>(
          {
            start: timeOf(first),
            end: timeOf(last) + Math.round(last.parentSourceMeasure.Duration.RealValue * WHOLE),
            left: across(first.PositionAndShape.AbsolutePosition.x),
            right: across(end.AbsolutePosition.x + end.Size.width),
            top: down(first.PositionAndShape.AbsolutePosition.y),
            gap: GAP,
            notes,
          },
          i === 1 ? 2 : 1,
        ),
      ];
    }),
  );
}

const colourOf = (colour: PencilColour) =>
  getComputedStyle(document.documentElement).getPropertyValue(`--pencil-${colour}`).trim() || colour;

/** Draws lines on the page itself, and returns typed words, which the PDF library has no letters for. */
export function writeOn(page: SVGSVGElement, marks: PencilMark[], rows: StaffRow[]) {
  const edge = Math.max(0, ...rows.map((row) => row.right));
  return marks.flatMap((mark) => {
    const drawn = drawMark(mark, rows, edge);
    if (!drawn) return [];
    const colour = colourOf(mark.colour);
    if (drawn.lines.length) {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      const look = {
        d: drawn.lines.map(pathOf).join(''),
        fill: 'none',
        stroke: colour,
        'stroke-width': drawn.width,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      };
      for (const [name, value] of Object.entries(look)) path.setAttribute(name, String(value));
      page.append(path);
    }
    return drawn.words ? [{ ...drawn.words, colour }] : [];
  });
}

/** Adds typed words as pictures. `scale` is how many millimetres a unit of the drawing is. */
export async function typeOn(
  pdf: Pick<jsPDF, 'addImage'>,
  { text, x, y, size, colour }: NonNullable<DrawnMark['words']> & { colour: string },
  scale: number,
) {
  const font = `700 ${size * SHARP}px Kalam, cursive`;
  // Nothing on the page may have used it yet.
  await document.fonts?.load(font, text);
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d')!;
  context.font = font;
  // Slanted letters reach past their own width.
  canvas.width = Math.ceil(context.measureText(text).width + size * SHARP * 0.4);
  canvas.height = Math.ceil(size * SHARP * 2);
  context.font = font;
  context.fillStyle = colour;
  context.textBaseline = 'middle';
  context.fillText(text, 0, canvas.height / 2);
  const [width, height] = [canvas.width, canvas.height].map((dots) => (dots / SHARP) * scale);
  pdf.addImage(canvas.toDataURL('image/png'), 'PNG', x * scale, y * scale - height / 2, width, height);
}
