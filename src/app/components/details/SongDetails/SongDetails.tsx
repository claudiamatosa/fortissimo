import { type Ref, useId, useLayoutEffect, useRef, useState } from 'react';
import { TextField } from '@/design-system/components/forms/TextField/TextField';
import { useT } from '@/i18n/useT';
import { readLink } from '@/logic/project/link';
import type { SongDetails as Details } from '@/logic/project/types';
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
 * Shows the words that the music fills in, in the same box: a new one would lose the focus, and what someone is typing
 * with it. If all of the words were selected they still are, so that typing replaces them.
 */
function useFilledIn(words: string | undefined, times = 0) {
  const box = useRef<HTMLInputElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when the music fills it in, not on each letter typed.
  useLayoutEffect(() => {
    const { current } = box;
    if (!times || !current || current.value.trim() === (words ?? '')) return;
    const isSelected = current.selectionStart === 0 && current.selectionEnd === current.value.length;
    current.value = words ?? '';
    if (isSelected && current === document.activeElement) current.select();
  }, [times]);
  return box;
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
  const title = useFilledIn(details.title, filledIn.title);
  const composer = useFilledIn(details.composer, filledIn.composer);
  const field = { maxLength: 200, autoComplete: 'off', spellCheck: false } as const;
  return (
    <form ref={ref} className={cx(styles.details, className)} onSubmit={(event) => event.preventDefault()}>
      <p className={styles.optional}>{t('details.optional')}</p>
      <TextField
        {...field}
        ref={title}
        label={t('details.title')}
        name="title"
        defaultValue={details.title}
        onChange={(event) => change({ title: event.target.value.trim() })}
      />
      <TextField
        {...field}
        ref={composer}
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
