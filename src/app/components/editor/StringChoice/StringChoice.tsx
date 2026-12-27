import { keyAtTick } from '@claudiamatosa/fortissimo-core/score/movements';
import { type Place, placesFor } from '@claudiamatosa/fortissimo-core/score/strings';
import type { WrittenNote } from '@claudiamatosa/fortissimo-core/score/types';
import type { ScoreEditor } from '@/app/components/editor/useScoreEditor';
import { Fingerboard } from '@/app/components/score/Fingerboard/Fingerboard';
import { useItemText } from '@/app/hooks/useItemText';
import { Choice } from '@/design-system/components/forms/Choice/Choice';
import { SwitchList } from '@/design-system/components/forms/SwitchList/SwitchList';
import { useT } from '@/i18n/useT';
import { useOpenProject } from '@/logic/project/projectStore';
import styles from './StringChoice.module.css';

interface StringChoiceProps {
  editor: ScoreEditor;
  note: WrittenNote;
  /** Where the note is played, chosen or worked out. */
  played: Place;
}

/** Every string the selected note can be played on, to choose another. */
export function StringChoice({ editor, note, played }: StringChoiceProps) {
  const t = useT();
  const { letter } = useItemText();
  const { score } = useOpenProject();
  const places = placesFor(note, keyAtTick(score, note.start).fifths).map((place) =>
    place.string === played.string ? played : place,
  );
  const how = ({ finger, position }: Place) => {
    if (finger === 0) return t('string.open');
    return t(position > 1 ? 'string.high' : 'string.finger', { finger });
  };
  return (
    <section className={styles.strings} aria-labelledby="string-and-finger">
      <h3 id="string-and-finger">{t('panel.stringAndFinger')}</h3>
      <Fingerboard midi={note.midi} places={places} current={played.string} />
      <Choice
        layout="menu"
        surface="dark"
        label={t('panel.string')}
        options={places.map((place) => ({
          value: place.string,
          label: t('string.name', { string: place.string }),
          detail: how(place),
        }))}
        value={played.string}
        onChange={editor.setString}
      />
      <SwitchList
        surface="dark"
        switches={[
          {
            name: t('panel.laterToo', { note: letter(note.midi, note.alter) }),
            on: editor.laterToo,
            onChange: editor.changeLaterToo,
          },
        ]}
      />
    </section>
  );
}
