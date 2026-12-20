import { Dialog } from '@/design-system/components/feedback/Dialog/Dialog';
import type { MessageId } from '@/i18n/locales';
import { useT } from '@/i18n/useT';
import styles from './AllShortcuts.module.css';

/** The keys as they are printed, or a message where they have words. */
const GROUPS: [title: MessageId, shortcuts: [keys: string | { id: MessageId }, does: MessageId][]][] = [
  [
    'shortcuts.everywhere',
    [
      [{ id: 'shortcuts.spaceKey' }, 'shortcuts.play'],
      [{ id: 'shortcuts.undoKeys' }, 'shortcuts.undo'],
      [{ id: 'shortcuts.redoKeys' }, 'shortcuts.redo'],
      ['P', 'shortcuts.pencil'],
      [{ id: 'shortcuts.exportKeys' }, 'shortcuts.export'],
      [{ id: 'shortcuts.pageKeys' }, 'shortcuts.movements'],
      [{ id: 'shortcuts.saveKeys' }, 'shortcuts.save'],
    ],
  ],
  [
    'mode.practice',
    [
      ['− +', 'shortcuts.slowerFaster'],
      ['R', 'shortcuts.repeat'],
      [{ id: 'shortcuts.leftRightKeys' }, 'shortcuts.note'],
      ['M', 'shortcuts.metronome'],
      ['F', 'shortcuts.fullScreen'],
    ],
  ],
  [
    'mode.arrange',
    [
      [{ id: 'shortcuts.leftRightKeys' }, 'shortcuts.note'],
      [{ id: 'shortcuts.upDownKeys' }, 'shortcuts.move'],
      [{ id: 'shortcuts.timeKeys' }, 'shortcuts.time'],
      [{ id: 'shortcuts.lengthKeys' }, 'shortcuts.length'],
      [{ id: 'shortcuts.fingerKeys' }, 'shortcuts.finger'],
      [{ id: 'shortcuts.stringKeys' }, 'shortcuts.string'],
      [{ id: 'shortcuts.deleteKey' }, 'shortcuts.toRest'],
      [{ id: 'shortcuts.enterKey' }, 'shortcuts.write'],
      [{ id: 'shortcuts.escapeKey' }, 'shortcuts.stop'],
    ],
  ],
  [
    'mode.compose',
    [
      [{ id: 'shortcuts.letterKeys' }, 'shortcuts.letters'],
      ['0', 'shortcuts.rest'],
      ['.', 'shortcuts.dot'],
      ['+ −', 'shortcuts.halfStep'],
      [{ id: 'shortcuts.octaveKeys' }, 'shortcuts.octave'],
    ],
  ],
  [
    'songs.title',
    [
      ['/', 'shortcuts.find'],
      ['A', 'shortcuts.add'],
      ['C', 'shortcuts.compose'],
    ],
  ],
];

/** Every key that does something, in one place. */
export function AllShortcuts({ onClose }: { onClose: () => void }) {
  const t = useT();
  return (
    <Dialog
      title={t('shortcuts.all')}
      close={t('shortcuts.close')}
      onCancel={onClose}
      details={
        <div className={styles.groups}>
          {GROUPS.map(([title, shortcuts]) => (
            <section key={title}>
              <h3>{t(title)}</h3>
              <dl>
                {shortcuts.map(([keys, does]) => (
                  <div key={does}>
                    <dt>
                      <kbd>{typeof keys === 'string' ? keys : t(keys.id)}</kbd>
                    </dt>
                    <dd>{t(does)}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      }
    />
  );
}
