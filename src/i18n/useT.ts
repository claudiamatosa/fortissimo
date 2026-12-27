import type { Key } from '@claudiamatosa/fortissimo-core/score/types';
import { useCallback } from 'react';
import { useIntl } from 'react-intl';
import type { MessageId } from './locales';

export type Translate = (id: MessageId, values?: Record<string, string | number>) => string;

/** Looks up text by its id in en.json. Unknown ids fail the type check. */
export function useT(): Translate {
  const intl = useIntl();
  return useCallback<Translate>((id, values) => intl.formatMessage({ id }, values), [intl]);
}

export const keyName = (t: Translate, { tonic, minor }: Key) =>
  t(minor ? 'key.minor' : 'key.major', { tonic: t(`note.${tonic}` as MessageId) });
