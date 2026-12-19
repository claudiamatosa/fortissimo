import { Link } from 'react-router';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import { cx } from '@/shared/text/cx';
import styles from './MoreRow.module.css';

interface MoreRowProps {
  name: string;
  /** What is chosen, or what it is for. */
  detail?: string;
  /** Goes to another page. Without it, the row is a button. */
  to?: string;
  /** Opens a page on another site, in a new tab. */
  href?: string;
  onClick?: () => void;
  /** Less to look at, for what can't be done here, such as a page that needs a bigger screen. */
  quiet?: boolean;
}

/** A line in More that opens something else. */
export function MoreRow({ name, detail, to, href, onClick, quiet }: MoreRowProps) {
  const className = cx(styles.row, quiet && styles.quiet);
  const content = (
    <>
      <strong>{name}</strong>
      {detail && <span>{detail}</span>}
      <Icon name={href ? 'original' : 'right'} />
    </>
  );
  if (href)
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
        {content}
      </a>
    );
  return to ? (
    <Link to={to} className={className}>
      {content}
    </Link>
  ) : (
    <button type="button" className={className} onClick={onClick}>
      {content}
    </button>
  );
}
