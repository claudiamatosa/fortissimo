import { type Ref, useId, useState } from 'react';
import { readLink } from '@/core/project/link';
import type { SongDetails as Details } from '@/core/project/types';
import { TextField } from '@/design-system/components/forms/TextField/TextField';
import { useT } from '@/i18n/useT';
import { cx } from '@/shared/text/cx';
import styles from './SongDetails.module.css';

interface SongDetailsProps {
  details: Details;
  onChange: (details: Details) => void;
  /** Goes up for a box each time the music fills it in, so that it shows the new words. */
  filledIn?: Partial<Record<'title' | 'composer', number>>;
  className?: string;
  ref?: Ref<HTMLFormElement>;
}

/**
 * The name of the song being made, who it is by and a link to the original. Each change is kept at once, so whatever is
 * typed goes with the song when it is ready. A box nobody typed in shows the words the music fills in. A link that isn't a web page is left out, and says so.
 */
export function SongDetails({ details, onChange, filledIn = {}, className, ref }: SongDetailsProps) {
  const t = useT();
  const hint = useId();
  const [link, setLink] = useState(details.link ?? '');
  const [isLinkWrong, setLinkWrong] = useState(false);
  const change = (next: Partial<Details>) => onChange({ ...details, ...next });
  const field = { maxLength: 200, autoComplete: 'off', spellCheck: false } as const;
  return (
    <form ref={ref} className={cx(styles.details, className)} onSubmit={(event) => event.preventDefault()}>
      <p className={styles.optional}>{t('details.optional')}</p>
      <TextField
        {...field}
        // Drawn again only when the music fills it in, which it does only where nothing was typed.
        key={`title-${filledIn.title ?? 0}`}
        label={t('details.title')}
        name="title"
        defaultValue={details.title}
        onChange={(event) => change({ title: event.target.value.trim() })}
      />
      <TextField
        {...field}
        key={`composer-${filledIn.composer ?? 0}`}
        label={t('details.composer')}
        name="composer"
        defaultValue={details.composer}
        onChange={(event) => change({ composer: event.target.value.trim() || undefined })}
      />
      <div className={styles.link}>
        <TextField
          {...field}
          maxLength={2000}
          inputMode="url"
          label={t('details.link')}
          name="link"
          value={link}
          aria-invalid={isLinkWrong}
          aria-describedby={isLinkWrong ? hint : undefined}
          onChange={(event) => {
            setLink(event.target.value);
            const read = readLink(event.target.value);
            if (read !== undefined) setLinkWrong(false);
            change({ link: read || undefined });
          }}
          // Only once the person has finished typing, so that it doesn't nag halfway through an address.
          onBlur={() => setLinkWrong(readLink(link) === undefined)}
        />
        {isLinkWrong && (
          <p id={hint} className={styles.wrong}>
            {t('details.notLink')}
          </p>
        )}
      </div>
    </form>
  );
}
