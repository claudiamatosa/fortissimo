import { pieceOf } from '@/logic/pieces/catalogue';
import { loadPiece } from '@/logic/pieces/loadPiece';
import type { Project } from './types';

/** The song that a walkthrough is shown on. It is made each time, and never kept in the browser. */
export const EXAMPLE_ID = 'example';
/** The piece that it is made from. */
export const EXAMPLE_PIECE = 'ode-to-joy';

export const isExample = ({ id }: Pick<Project, 'id'>) => id === EXAMPLE_ID;

/** A short song with a backing, as if it had been added from sheet music. */
export async function exampleSong(): Promise<Project> {
  return { ...(await loadPiece(pieceOf(EXAMPLE_PIECE)!)), id: EXAMPLE_ID };
}
