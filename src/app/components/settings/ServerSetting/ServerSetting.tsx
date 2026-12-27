import { useId, useRef, useState } from 'react';
import { useServerSetting } from '@/app/hooks/useServer';
import { Button } from '@/design-system/components/actions/Button/Button';
import { Choice } from '@/design-system/components/forms/Choice/Choice';
import { TextField } from '@/design-system/components/forms/TextField/TextField';
import shared from '@/design-system/shared.module.css';
import { useT } from '@/i18n/useT';
import { hostOf, readAddress } from '@/logic/server/address';
import { checkServer } from '@/logic/server/inWorker';
import { makeScoresHere, makeScoresOn } from '@/logic/server/setting';
import styles from './ServerSetting.module.css';

const GUIDE = 'https://claudiamatosa.github.io/fortissimo-api/';

const PROBLEMS = {
  address: 'server.problem.address',
  offline: 'server.problem.offline',
  key: 'server.problem.key',
  other: 'server.problem.other',
} as const;

type Attempt = 'connecting' | { problem: keyof typeof PROBLEMS; host: string };

/**
 * Whether scores are made on this device or on a server that runs fortissimo-api. A server is only used once it has
 * answered with this address and key. Until then nothing changes.
 */
export function ServerSetting() {
  const t = useT();
  const note = useId();
  const { on, server } = useServerSetting();
  const [place, setPlace] = useState<'device' | 'server'>(on ? 'server' : 'device');
  const [address, setAddress] = useState(server?.address ?? '');
  const [key, setKey] = useState(server?.key ?? '');
  const [attempt, setAttempt] = useState<Attempt>();
  const isConnecting = attempt === 'connecting';
  /** Goes up with every choice, so that an answer that comes after a change of mind is left out. */
  const choices = useRef(0);

  const choose = (next: typeof place) => {
    choices.current += 1;
    setPlace(next);
    setAttempt(undefined);
    if (next === 'device') makeScoresHere();
  };

  const connect = async () => {
    const read = readAddress(address);
    if (!read) return setAttempt({ problem: 'address', host: '' });
    const typed = { address: read, ...(key.trim() && { key: key.trim() }) };
    setAddress(read);
    setAttempt('connecting');
    const choice = choices.current;
    const reason = await checkServer(typed);
    if (choice !== choices.current) return;
    if (!reason) {
      makeScoresOn(typed);
      return setAttempt(undefined);
    }
    const problem = reason === 'server-offline' ? 'offline' : reason === 'server-key' ? 'key' : 'other';
    setAttempt({ problem, host: hostOf(read) });
  };

  const status = () => {
    if (attempt === 'connecting') return t('server.connecting');
    if (attempt) return t(PROBLEMS[attempt.problem], { host: attempt.host, origin: location.origin });
    return on && server ? t('server.connected', { host: hostOf(server.address) }) : t('server.notYet');
  };

  return (
    <section>
      <h2>{t('server.title')}</h2>
      <Choice
        label={t('server.title')}
        options={[
          { value: 'device', label: t('server.device') },
          { value: 'server', label: t('server.own') },
        ]}
        value={place}
        onChange={choose}
      />
      {place === 'device' ? (
        <p>{t('server.deviceHint')}</p>
      ) : (
        <>
          <p>{t('server.hint')}</p>
          <a href={GUIDE} target="_blank" rel="noopener noreferrer" className={styles.guide}>
            {t('server.guide')} <span className={shared.visuallyHidden}>({t('credits.newTab')})</span>
          </a>
          <form
            className={styles.form}
            // The address is checked here, with an explanation, in place of the message of the browser.
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              void connect();
            }}
          >
            <TextField
              label={t('server.address')}
              type="url"
              autoComplete="off"
              spellCheck={false}
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              disabled={isConnecting}
              aria-describedby={note}
            />
            <p id={note} className={styles.note}>
              {t('server.addressNote', { origin: location.origin })}
            </p>
            <TextField
              label={t('server.key')}
              type="password"
              autoComplete="off"
              value={key}
              onChange={(event) => setKey(event.target.value)}
              disabled={isConnecting}
            />
            <Button appearance="primary" type="submit" disabled={isConnecting}>
              {t('server.connect')}
            </Button>
          </form>
          <p role="status" className={attempt && !isConnecting ? styles.problem : undefined}>
            {status()}
          </p>
        </>
      )}
    </section>
  );
}
