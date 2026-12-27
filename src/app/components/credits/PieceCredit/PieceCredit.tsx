import { pieceOf } from '@/logic/pieces/catalogue';
import styles from './PieceCredit.module.css';
import { useCreditParts } from './useCreditText';

/**
 * Where the music of a starter piece comes from, at the end of its sheet. It is there whatever the licence, and also
 * after changes. A song of one's own has none, nor has a piece that this version of the app doesn't have.
 */
export function PieceCredit({ starter }: { starter?: string }) {
  const partsOf = useCreditParts();
  const piece = pieceOf(starter);
  if (!piece) return null;
  const { source, link, licence } = piece.credit;
  const { before, after } = partsOf(piece);
  return (
    <p className={styles.credit} data-testid="piece-credit">
      {before}{' '}
      <a href={link} target="_blank" rel="noopener noreferrer" translate="no">
        {source}
      </a>
      {after}.{' '}
      <a href={licence.link} target="_blank" rel="noopener noreferrer">
        {licence.name}
      </a>
    </p>
  );
}
