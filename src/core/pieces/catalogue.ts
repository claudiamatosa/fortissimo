export const LEVELS = ['beginner', 'intermediate', 'advanced'] as const;
/** How hard a piece is. The Beginner, Intermediate and Expert scores of a recording are something else. */
export type PieceLevel = (typeof LEVELS)[number];

/** Where the music of a piece came from. Every piece has one, whatever its licence. */
export interface PieceCredit {
  /** The edition it was made from. */
  source: string;
  link: string;
  /** Who made that edition, where it is known. */
  by?: string;
  licence: { name: string; link: string };
  /** How it was made for the app: from a file, or note by note from a print. */
  made: 'converted' | 'typeset';
}

/** A piece that people can choose without adding music of their own. */
export interface Piece {
  /** Kept in the songs that are made from it, so it never changes. */
  id: string;
  title: string;
  composer: string;
  level: PieceLevel;
  /** The address of the music, which is only fetched when it is chosen. */
  url: string;
  credit: PieceCredit;
}

// A small file would otherwise become part of the code, at an address that the page isn't allowed to fetch.
const files = import.meta.glob<string>('./music/*.mxl', { query: '?url&no-inline', import: 'default', eager: true });

const PUBLIC_DOMAIN = { name: 'Public domain', link: 'https://creativecommons.org/publicdomain/mark/1.0/' };

const DETAILS: Omit<Piece, 'url'>[] = [
  {
    id: 'twinkle',
    title: 'Twinkle, Twinkle, Little Star',
    composer: 'Traditional',
    level: 'beginner',
    credit: {
      source: 'Mozarts Werke, Serie XXI, No. 6 (the theme of K. 265). Breitkopf & Härtel, Leipzig, 1878',
      link: 'https://imslp.org/wiki/12_Variations_on_%27Ah,_vous_dirai-je_maman%27,_K.265/300e_(Mozart,_Wolfgang_Amadeus)',
      licence: PUBLIC_DOMAIN,
      made: 'typeset',
    },
  },
  {
    id: 'frere-jacques',
    title: 'Frère Jacques',
    composer: 'Traditional',
    level: 'beginner',
    credit: {
      source: 'La Clé du Caveau, No. 726. Capelle et Renand, Paris, 1811',
      link: 'https://archive.org/details/laclducaveau00cape',
      licence: PUBLIC_DOMAIN,
      made: 'typeset',
    },
  },
  {
    id: 'ode-to-joy',
    title: 'Ode to Joy',
    composer: 'L. van Beethoven',
    level: 'beginner',
    credit: {
      source: 'Beethovens Werke, Serie 1, No. 9. Breitkopf & Härtel, Leipzig, 1864',
      link: 'https://imslp.org/wiki/Symphony_No.9,_Op.125_(Beethoven,_Ludwig_van)',
      licence: PUBLIC_DOMAIN,
      made: 'typeset',
    },
  },
  {
    id: 'long-long-ago',
    title: 'Long, Long Ago',
    composer: 'T. H. Bayly',
    level: 'beginner',
    credit: {
      source: 'Cramer, Addison & Beale, London, 1839',
      link: 'https://archive.org/details/BaylyLongLongAgo1839Sheetmusic',
      licence: PUBLIC_DOMAIN,
      made: 'typeset',
    },
  },
  {
    id: 'minuet-in-g',
    title: 'Minuet in G',
    composer: 'C. Petzold',
    level: 'intermediate',
    credit: {
      source: 'Bachs Werke, vol. 43.2, ed. P. Waldersee. Breitkopf & Härtel, Leipzig, 1894. From the Mutopia Project',
      link: 'https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=75',
      by: 'Allen Garvin',
      licence: PUBLIC_DOMAIN,
      made: 'converted',
    },
  },
  {
    id: 'greensleeves',
    title: 'Greensleeves',
    composer: 'Traditional',
    level: 'intermediate',
    credit: {
      source: 'W. Chappell, Popular Music of the Olden Time, vol. 1, p. 230. Cramer, Beale & Chappell, London, 1859',
      link: 'https://archive.org/details/popularmusicofol01chapuoft',
      licence: PUBLIC_DOMAIN,
      made: 'typeset',
    },
  },
  {
    id: 'spring',
    title: 'Spring, from The Four Seasons',
    composer: 'A. Vivaldi',
    level: 'intermediate',
    credit: {
      source: 'RV 269, opening theme of the first movement. Le Cène, Amsterdam, 1725',
      link: 'https://imslp.org/wiki/Violin_Concerto_in_E_major,_RV_269_(Vivaldi,_Antonio)',
      licence: PUBLIC_DOMAIN,
      made: 'typeset',
    },
  },
  {
    id: 'concerto-in-b-minor',
    title: 'Concerto in B minor',
    composer: 'O. Rieding',
    level: 'intermediate',
    credit: {
      source: 'Op. 35. Bosworth & Co., Leipzig, 1909. From the Mutopia Project',
      link: 'https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1781',
      by: 'Michael Fischer v. Mollard',
      licence: { name: 'CC BY 3.0', link: 'https://creativecommons.org/licenses/by/3.0/' },
      made: 'converted',
    },
  },
  {
    id: 'meditation',
    title: 'Méditation, from Thaïs',
    composer: 'J. Massenet',
    level: 'advanced',
    credit: {
      source: 'Transcribed for violin and piano by M. P. Marsick. Heugel, Paris, 1894',
      link: 'https://archive.org/details/ThaisMeditationViolinPiano',
      licence: PUBLIC_DOMAIN,
      made: 'typeset',
    },
  },
  {
    id: 'gigue',
    title: 'Gigue, from Partita No. 2',
    composer: 'J. S. Bach',
    level: 'advanced',
    credit: {
      source: 'BWV 1004. Bachs Werke, vol. 27.1, ed. A. Dörffel. Breitkopf & Härtel, Leipzig, 1879',
      link: 'https://archive.org/details/bach-gesellschaft-ausgabe',
      licence: PUBLIC_DOMAIN,
      made: 'typeset',
    },
  },
  {
    id: 'concerto-in-a-minor',
    title: 'Concerto in A minor',
    composer: 'J. S. Bach',
    level: 'advanced',
    credit: {
      source: 'BWV 1041, first movement. Bachs Werke, vol. 21.1, ed. W. Rust. Breitkopf & Härtel, Leipzig, 1874',
      link: 'https://archive.org/details/bach-gesellschaft-ausgabe',
      licence: PUBLIC_DOMAIN,
      made: 'typeset',
    },
  },
  {
    id: 'moto-perpetuo',
    title: 'Moto perpetuo',
    composer: 'N. Paganini',
    level: 'advanced',
    credit: {
      source: 'Op. 11, ed. F. David. Breitkopf & Härtel, Leipzig',
      link: 'https://archive.org/details/imslp-perpetuo-op11-paganini-niccol',
      licence: PUBLIC_DOMAIN,
      made: 'typeset',
    },
  },
];

/** In order of level. */
export const PIECES: readonly Piece[] = DETAILS.map((piece) => ({ ...piece, url: files[`./music/${piece.id}.mxl`] }));

export const pieceOf = (id?: string) => PIECES.find((piece) => piece.id === id);

/** The pieces that aren't among the songs. One that was deleted is offered again. */
export function offeredPieces(songs: { starter?: string }[]): Piece[] {
  const here = new Set(songs.map(({ starter }) => starter));
  return PIECES.filter(({ id }) => !here.has(id));
}

/** One piece of each level in turn, so that those shown first aren't all as hard as each other. */
export function alternating(pieces: readonly Piece[]): Piece[] {
  const levels = LEVELS.map((level) => pieces.filter((piece) => piece.level === level));
  const longest = Math.max(...levels.map(({ length }) => length));
  return Array.from({ length: longest }, (_, i) => levels.flatMap((level) => level[i] ?? [])).flat();
}
