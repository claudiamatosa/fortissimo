import type { Span, WrittenNote } from '@claudiamatosa/fortissimo-core/score/types';
import type { ScoreEditor } from '@/app/components/editor/useScoreEditor';
import { useItemText } from '@/app/hooks/useItemText';
import { Button } from '@/design-system/components/actions/Button/Button';
import { EditorStepper } from '@/design-system/components/editor/EditorStepper/EditorStepper';
import { useT } from '@/i18n/useT';
import { useOpenProject } from '@/logic/project/projectStore';
import styles from './SpanDetails.module.css';

interface SpanDetailsProps {
  editor: ScoreEditor;
  /** The note it begins on. */
  note: WrittenNote;
  span: Span;
}

/** Where a slur or a change of loudness starts and ends. The circles on the score do the same. */
export function SpanDetails({ editor, note, span }: SpanDetailsProps) {
  const t = useT();
  const text = useItemText();
  const { score } = useOpenProject();
  const end = note.spans![span]!;
  const first = score.notes.findIndex((n) => n.start === note.start);
  const last = score.notes.findIndex((n) => n.start === end);
  // The two ends are never on the same note.
  const isShortest = last - first <= 1;
  return (
    <div className={styles.span}>
      <EditorStepper
        surface="dark"
        stacked
        label={t('panel.startsOn')}
        value={text.place(note.start)}
        less={{
          icon: 'left',
          label: t('panel.startEarlier'),
          disabled: first === 0,
          onClick: () => editor.moveSpanStart(span, -1),
        }}
        more={{
          icon: 'right',
          label: t('panel.startLater'),
          disabled: isShortest,
          onClick: () => editor.moveSpanStart(span, 1),
        }}
      />
      <EditorStepper
        surface="dark"
        stacked
        label={t(`panel.ends.${span}`)}
        value={text.place(end)}
        less={{
          icon: 'left',
          label: t('panel.endEarlier'),
          disabled: isShortest,
          onClick: () => editor.moveSpanEnd(span, -1),
        }}
        more={{
          icon: 'right',
          label: t('panel.endLater'),
          disabled: last === score.notes.length - 1,
          onClick: () => editor.moveSpanEnd(span, 1),
        }}
      />
      <div className={styles.actions}>
        <Button appearance="outlined-on-dark" onClick={() => editor.openSpan(undefined)}>
          {t('panel.backToNote')}
        </Button>
        <Button appearance="outlined-on-dark" onClick={() => editor.toggleSpan(span)}>
          {t('edit.delete')}
        </Button>
      </div>
    </div>
  );
}
