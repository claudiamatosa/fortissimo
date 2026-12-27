import { readMusicXml } from '@claudiamatosa/fortissimo-core/score/readMusicXml';
import { sheetSong } from '@/logic/project/sheetSong';
import type { Project } from '@/logic/project/types';
import type { Piece } from './catalogue';

/** A new song from a piece. The music is fetched from the app itself, or from what is kept for use offline. */
export async function loadPiece({ id, title, composer, url, credit }: Piece, signal?: AbortSignal): Promise<Project> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`The music of ${id} could not be fetched: ${response.status}`);
  const fileName = `${id}.mxl`;
  const song = sheetSong(readMusicXml(await response.arrayBuffer(), fileName), { title, fileName });
  return { ...song, title, composer, link: credit.link, starter: id };
}
