import { ACCEPTED_SHEET_MUSIC, isSheetMusic } from '@claudiamatosa/fortissimo-core/score/readMusicXml';
import { ACCEPTED_AUDIO, isAudioFile, withoutExtension } from '@/logic/audio/formats';
import { EngineError } from '@/logic/engine/types';

/** More than ten minutes at studio quality. Anything larger could use up the computer's memory before its length is known. */
const LARGEST_FILE = 500_000_000;

/** Somewhere a song can be read from, and read again after a failure. */
export interface Source {
  title: string;
  fileName: string;
  load: (signal: AbortSignal) => Promise<ArrayBuffer>;
  /** The person chose to make the score on the processor, without WebGPU. */
  allowSlow?: boolean;
  /** A PDF, or pictures of pages in order, for homr-web to read. */
  files?: File[];
  /** The recording as it was chosen, for sending to a server. */
  file?: File;
}

/** Sheet music printed on paper: a PDF, or pictures of its pages. */
const PICTURED = /\.(pdf|png|jpe?g|webp)$/i;
export const ACCEPTED_PICTURED = '.pdf,.png,.jpg,.jpeg,.webp';
export const isPicturedMusic = (name: string) => PICTURED.test(name);

/** For the `accept` attribute of a file input: recordings and sheet music. */
export const ACCEPTED_FILES = `${ACCEPTED_AUDIO},${ACCEPTED_SHEET_MUSIC},${ACCEPTED_PICTURED}`;

/** Whether a new song can start from this file. */
export const isAcceptedFile = (name: string) => isAudioFile(name) || isSheetMusic(name) || isPicturedMusic(name);

export const fromFile = (file: File): Source => ({
  title: withoutExtension(file.name).replace(/\.(musicxml|xml|mxl)$/i, ''),
  fileName: file.name,
  file,
  load: async () => {
    if (file.size > LARGEST_FILE) throw new EngineError('too-long');
    return file.arrayBuffer();
  },
});

/** A PDF, or pictures of its pages read as one piece in the order of their names, named after the first. */
export function fromPictures(files: File[]): Source {
  const ordered = [...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  return {
    title: ordered[0].name.replace(/\.[^.]+$/, ''),
    fileName: ordered[0].name,
    files: ordered,
    load: async () => ordered[0].arrayBuffer(),
  };
}
