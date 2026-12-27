import { nextLength } from '@claudiamatosa/fortissimo-core/score/edit';
import { isNote } from '@claudiamatosa/fortissimo-core/score/items';
import { isOpenNote, type Place } from '@claudiamatosa/fortissimo-core/score/strings';
import type { Finger, ScoreItem } from '@claudiamatosa/fortissimo-core/score/types';
import type { ScoreEditor } from '@/app/components/editor/useScoreEditor';
import { useItemText } from '@/app/hooks/useItemText';
import { Button } from '@/design-system/components/actions/Button/Button';
import { EditorStepper } from '@/design-system/components/editor/EditorStepper/EditorStepper';
import { useT } from '@/i18n/useT';
import styles from './NoteDetails.module.css';

interface NoteDetailsProps {
  editor: ScoreEditor;
  item: ScoreItem;
  /** Where the note is played, chosen or worked out. */
  played?: Place;
}

/** The pitch, finger, length and place of the selected note or rest, each with a button either way. */
export function NoteDetails({ editor, item, played }: NoteDetailsProps) {
  const t = useT();
  const text = useItemText();
  const { tuplet } = editor;
  const note = isNote(item) ? item : undefined;
  const longer = nextLength(item.length, 1);
  const shorter = nextLength(item.length, -1);
  const tupletName = tuplet && text.tupletName(tuplet.actual);
  const finger = played?.finger;
  const isFixed = Boolean(tuplet);
  return (
    <section className={styles.details} aria-labelledby="note-details">
      <div className={styles.heading}>
        <h3 id="note-details">{t(note ? 'edit.note' : 'edit.rest')}</h3>
        {note ? (
          <Button appearance="outlined-on-dark" onClick={editor.remove}>
            {t('edit.delete')}
          </Button>
        ) : (
          <Button appearance="outlined-on-dark" onClick={() => editor.startAdding('note')}>
            {t('edit.addNote')}
          </Button>
        )}
      </div>
      {note && (
        <>
          <EditorStepper
            surface="dark"
            label={t('panel.pitch')}
            value={text.pitch(note.midi, note.alter)}
            less={{ icon: 'minus', label: t('panel.lower'), onClick: () => editor.move(-1, note.start) }}
            more={{ icon: 'plus', label: t('panel.higher'), onClick: () => editor.move(1, note.start) }}
          />
          <EditorStepper
            surface="dark"
            label={t('panel.finger')}
            value={finger === undefined ? t('panel.noFinger') : String(finger)}
            less={{
              icon: 'minus',
              label: t('panel.fingerDown'),
              // Only a note that is an open string can go without a finger.
              disabled: !finger || (finger === 1 && !(note && isOpenNote(note.midi))),
              onClick: () => editor.setFinger((finger! - 1) as Finger),
            }}
            more={{
              icon: 'plus',
              label: t('panel.fingerUp'),
              disabled: finger === 4,
              onClick: () => editor.setFinger(((finger ?? 0) + 1) as Finger),
            }}
          />
        </>
      )}
      <EditorStepper
        surface="dark"
        label={t('edit.length')}
        value={text.shortLength(item)}
        less={{
          icon: 'minus',
          label: t('panel.shorter'),
          disabled: isFixed || !shorter,
          onClick: () => shorter && editor.setLength(shorter),
        }}
        more={{
          icon: 'plus',
          label: t('panel.longer'),
          disabled: isFixed || !longer,
          onClick: () => longer && editor.setLength(longer),
        }}
      />
      <EditorStepper
        surface="dark"
        label={t('panel.starts')}
        value={text.beat(item.start)}
        less={{ icon: 'minus', label: t('panel.earlier'), disabled: isFixed, onClick: () => editor.moveInTime(-1) }}
        more={{ icon: 'plus', label: t('panel.later'), disabled: isFixed, onClick: () => editor.moveInTime(1) }}
      />
      {tupletName && (
        <div className={styles.tuplet}>
          <p>{t('panel.tupletHint', { name: tupletName, kind: note ? 'note' : 'rest' })}</p>
          <Button appearance="outlined-on-dark" onClick={editor.removeTuplet}>
            {t('panel.removeTuplet', { name: tupletName })}
          </Button>
        </div>
      )}
    </section>
  );
}
