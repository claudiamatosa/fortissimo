import type { GraphicalNote, OpenSheetMusicDisplay } from 'opensheetmusicdisplay';
import { useEffect, useMemo, useRef, useState } from 'react';
import { WHOLE } from '@/core/score/ticks';
import type { Violin } from '@/core/score/types';
import { drawable, SPACER } from './drawable';

export interface DrawnItem {
  /** Written position in ticks. */
  start: number;
  end: number;
  isRest: boolean;
  element: SVGGElement;
}

/** Where a bar was drawn, in pixels from the top left of the score. */
export interface DrawnMeasure {
  start: number;
  end: number;
  left: number;
  right: number;
  /** Where music can start, after any clef, key and time signature. */
  inner: number;
  /** The top line of the staff, and the distance between lines. */
  top: number;
  gap: number;
  /** The bottom line of the staff below, for what covers both staves. */
  bottom?: number;
}

/** One staff, on every line of music. */
export interface DrawnScore {
  items: DrawnItem[];
  measures: DrawnMeasure[];
}

/** The title of a movement, where the library drew it: the top of the words, in pixels from the top left. */
export interface DrawnHeading {
  title: string;
  /** Where the movement starts, counted from 0. */
  measure: number;
  top: number;
  left: number;
}

interface DrawOptions {
  zoom?: number;
  /** Draw empty bars one by one, instead of joining them into one long rest. */
  everyBar?: boolean;
  /** Centre the music when one line does not fill the width. */
  centred?: boolean;
  /** The violin that is open, in a score with two. */
  violin?: Violin;
}

const EMPTY: DrawnScore = { items: [], measures: [] };

/** The library's units, at full size. */
const PIXELS = 10;

/** Scores are drawn a little smaller where there is little room. */
const sizeFor = (width: number) => (width < 420 ? 0.7 : 0.9);

/** Tries twice, because a connection can drop for a moment, and leaving the page stops what is loading. */
async function loadLibrary() {
  const load = () => import('opensheetmusicdisplay');
  return load().catch(async () => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return load();
  });
}

/** Draws the score inside `host`, and again when the notes or the space for them change. */
export function useDrawnScore(
  musicXml: string,
  { zoom = 1, everyBar = false, centred = false, violin = 1 }: DrawOptions,
) {
  const host = useRef<HTMLDivElement>(null);
  const [staves, setStaves] = useState<DrawnScore[]>([EMPTY]);
  const [headings, setHeadings] = useState<DrawnHeading[]>([]);
  const [width, setWidth] = useState(0);
  const [failure, setFailure] = useState<{ error: unknown }>();
  // Shows the crash page, which starts the app again. A tab left open since an older version needs that.
  if (failure) throw failure.error;

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(host.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!width) return;
    let stale = false;
    void (async () => {
      const { OpenSheetMusicDisplay } = await loadLibrary();
      const sheet = document.createElement('div');
      sheet.style.width = `${width}px`;
      const ink = getComputedStyle(document.documentElement).getPropertyValue('--score-ink').trim();
      const osmd = new OpenSheetMusicDisplay(sheet, {
        autoResize: false,
        backend: 'svg',
        drawTitle: false,
        drawPartNames: false,
        defaultColorMusic: ink || undefined,
        autoBeam: true,
        // Each movement starts on a new line, as the score says.
        newSystemFromXML: true,
        // Inside a line they could be taken for finger numbers.
        drawMeasureNumbersOnlyAtSystemStart: true,
        autoGenerateMultipleRestMeasuresFromRestMeasures: !everyBar,
      });
      const size = sizeFor(width) * zoom;
      await osmd.load(drawable(musicXml));
      const target = host.current;
      if (stale || !target) return;
      // Holding the height stops the page from scrolling away while the score is empty.
      target.style.height = `${target.offsetHeight}px`;
      // The library measures text while drawing, so the sheet must be on the page.
      target.replaceChildren(sheet);
      osmd.zoom = size;
      osmd.render();
      target.style.height = '';
      const drawn = readDrawing(osmd);
      setStaves(centred ? centre(drawn, sheet, width) : drawn);
      setHeadings(readHeadings(musicXml, sheet, target));
    })().catch((error) => {
      if (!stale) setFailure({ error });
    });
    return () => {
      stale = true;
    };
  }, [musicXml, width, zoom, everyBar, centred]);

  const isSecond = violin === 2 && staves.length > 1;
  const [drawn, beside = EMPTY] = isSecond ? [staves[1], staves[0]] : staves;
  const both = useMemo(() => joined(staves), [staves]);
  return {
    host,
    /** The open staff. */
    drawn,
    /** The other one, which is empty in a score with one violin. */
    beside,
    /** The measures of both staves together, for what covers them. */
    both,
    /** The titles of movements, which the page shows as headings in place of the drawn words. */
    headings,
  };
}

const UNESCAPED: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" };

/**
 * Finds the words the library drew for each movement title, which toMusicXml marks with an id, and hides them: the
 * page puts a heading in their place, which screen readers can find and which looks like the rest of the page.
 */
const SPACER_FIRST = new RegExp(`^${SPACER}-*\\s+`);

function readHeadings(musicXml: string, sheet: HTMLElement, host: HTMLElement): DrawnHeading[] {
  const pattern = /<direction[^>]*id="movement-(\d+)"[^>]*><direction-type><words[^>]*>([^<]*)<\/words>/g;
  const titles = [...musicXml.matchAll(pattern)].map(([, measure, text]) => ({
    measure: Number(measure),
    title: text.replace(/&\w+;/g, (e) => UNESCAPED[e] ?? e),
  }));
  const texts = [...sheet.querySelectorAll<SVGElement>('svg text')];
  for (const text of texts) if (text.textContent?.startsWith(SPACER)) text.style.visibility = 'hidden';
  const origin = host.getBoundingClientRect();
  return titles.flatMap(({ title, measure }) => {
    // The library sometimes draws the spacer and the title as one text.
    const i = texts.findIndex((text) => text.textContent?.replace(SPACER_FIRST, '') === title);
    if (i < 0) return [];
    const [text] = texts.splice(i, 1);
    text.style.visibility = 'hidden';
    const { top, left } = text.getBoundingClientRect();
    return [{ title, measure, top: top - origin.top, left: left - origin.left }];
  });
}

/** Moves the sheet, and the recorded places with it, so that the space on both sides is the same. */
function centre(staves: DrawnScore[], sheet: HTMLElement, width: number): DrawnScore[] {
  const [{ measures }] = staves;
  if (!measures.length) return staves;
  const left = Math.min(...measures.map((m) => m.left));
  const right = Math.max(...measures.map((m) => m.right));
  const by = (width - right - left) / 2;
  sheet.style.transform = `translateX(${by}px)`;
  const move = (m: DrawnMeasure) => ({ ...m, left: m.left + by, right: m.right + by, inner: m.inner + by });
  return staves.map((staff) => ({ ...staff, measures: staff.measures.map(move) }));
}

/** The measures of the first staff, down to the last line of the second one. */
function joined([first, second]: DrawnScore[]): DrawnMeasure[] {
  if (!second) return first.measures;
  return first.measures.map((measure, i) => {
    const below = second.measures[i];
    return below ? { ...measure, bottom: below.top + 4 * below.gap } : measure;
  });
}

function readDrawing(osmd: OpenSheetMusicDisplay): DrawnScore[] {
  const staves = osmd.GraphicSheet.MeasureList[0]?.map((_, staff) => readStaff(osmd, staff)) ?? [];
  return staves.length ? staves : [EMPTY];
}

function readStaff(osmd: OpenSheetMusicDisplay, staff: number): DrawnScore {
  const score: DrawnScore = { items: [], measures: [] };
  const gap = PIXELS * osmd.zoom;
  for (const { [staff]: measure } of osmd.GraphicSheet.MeasureList) {
    if (!measure) continue;
    const { parentSourceMeasure: source, PositionAndShape: shape } = measure;
    const joined = source.multipleRestMeasures || 1;
    // The first of several joined bars stands for all of them.
    if (source.isReducedToMultiRest && !source.multipleRestMeasures) continue;
    const start = Math.round(source.AbsoluteTimestamp.RealValue * WHOLE);
    const left = shape.AbsolutePosition.x * gap;
    score.measures.push({
      start,
      end: start + joined * Math.round(source.Duration.RealValue * WHOLE),
      left,
      right: left + shape.Size.width * gap,
      inner: left + measure.beginInstructionsWidth * gap,
      top: shape.AbsolutePosition.y * gap,
      gap,
    });
    for (const entry of measure.staffEntries) {
      for (const voice of entry.graphicalVoiceEntries) {
        for (const note of voice.notes as (GraphicalNote & { getSVGGElement?(): SVGGElement | null })[]) {
          const element = note.getSVGGElement?.();
          // Grace notes are drawn at the time of the note they lead into, and are part of it.
          if (!element || note.sourceNote.IsGraceNote) continue;
          const at = Math.round(note.sourceNote.getAbsoluteTimestamp().RealValue * WHOLE);
          const end = at + Math.round(note.sourceNote.Length.RealValue * WHOLE);
          score.items.push({ start: at, end, isRest: note.sourceNote.isRest(), element });
        }
      }
    }
  }
  return score;
}
