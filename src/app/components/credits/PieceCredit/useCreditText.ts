import { useT } from '@/i18n/useT';
import type { Piece } from '@/logic/pieces/catalogue';

/** The parts of a credit: what comes before the edition, which is a link where links can be, and what comes after it. */
export function useCreditParts() {
  const t = useT();
  return ({ composer, credit: { by, made } }: Piece) => ({
    before: `${composer === 'Traditional' ? t('credit.traditional') : t('credit.composer', { composer })} ${t(`credit.${made}`)}`,
    after: by ? `, ${t('credit.by', { by })}` : '',
  });
}

/** Where the music of a piece comes from, for a file, where the addresses are written out. */
export function useCreditText() {
  const partsOf = useCreditParts();
  return (piece: Piece) => {
    const { source, link, licence } = piece.credit;
    const { before, after } = partsOf(piece);
    return `${before} ${source}${after} (${link}). ${licence.name} (${licence.link})`;
  };
}
