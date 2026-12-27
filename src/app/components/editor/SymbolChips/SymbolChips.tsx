import { measureOf } from '@claudiamatosa/fortissimo-core/score/edit';
import { isNote } from '@claudiamatosa/fortissimo-core/score/items';
import type { ScoreItem, Span } from '@claudiamatosa/fortissimo-core/score/types';
import type { ReactNode } from 'react';
import { isJump, JUMPS } from '@/app/components/editor/jumps';
import type { ScoreEditor } from '@/app/components/editor/useScoreEditor';
import { Chip } from '@/design-system/components/actions/Chip/Chip';
import { useT } from '@/i18n/useT';
import { useOpenProject } from '@/logic/project/projectStore';
import styles from './SymbolChips.module.css';

/** What is written on the selected note or rest and on the measure around it, each with a cross to take it away. */
export function SymbolChips({ editor, item }: { editor: ScoreEditor; item: ScoreItem }) {
  const t = useT();
  const { score } = useOpenProject();
  const note = isNote(item) ? item : undefined;
  const signs = score.signs?.[measureOf(score, item)] ?? [];

  const chip = (label: string, onRemove: () => void, onOpen?: () => void) => (
    <Chip
      key={label}
      label={label}
      remove={t('panel.removeSymbol', { name: label })}
      onRemove={onRemove}
      open={t('panel.openSpan')}
      onOpen={onOpen}
    />
  );
  const onItem = [
    ...(note?.tied ? [chip(t('edit.tied'), editor.toggleTie)] : []),
    // Only what was chosen. Strings and fingers that are worked out can't be taken away.
    ...(note?.string ? [chip(t('string.name', { string: note.string }), () => editor.setString(undefined))] : []),
    ...(note?.finger === undefined ? [] : [chip(t(`symbol.finger-${note.finger}`), () => editor.setFinger(undefined))]),
    ...(item.marks ?? []).map((mark) => chip(t(`symbol.${mark}`), () => editor.toggleMark(mark))),
    ...(note?.loudness ? [chip(t(`symbol.${note.loudness}`), () => editor.setLoudness(note.loudness!))] : []),
    ...(Object.keys(note?.spans ?? {}) as Span[]).map((span) =>
      chip(
        t(`symbol.${span}`),
        () => editor.toggleSpan(span),
        () => editor.openSpan(span),
      ),
    ),
  ];
  const onMeasure = signs.map((sign) =>
    chip(isJump(sign) ? JUMPS[sign] : t(`sign.${sign}`), () => editor.toggleSign(sign)),
  );
  const section = (title: string, chips: ReactNode[]) =>
    chips.length > 0 && (
      <section className={styles.symbols}>
        <h3>{title}</h3>
        <div>{chips}</div>
      </section>
    );
  return (
    <>
      {section(t(note ? 'panel.onNote' : 'panel.onRest'), onItem)}
      {section(t('panel.onMeasure'), onMeasure)}
    </>
  );
}
