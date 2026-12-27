import { keyAtTick } from '@claudiamatosa/fortissimo-core/score/movements';
import { SIXTEENTH } from '@claudiamatosa/fortissimo-core/score/ticks';
import { MIDDLE_LINE } from '@claudiamatosa/fortissimo-core/score/write';
import { DraftNote } from '@/app/components/editor/DraftNote/DraftNote';
import { DraftRest } from '@/app/components/editor/DraftRest/DraftRest';
import { type Draft, draftPitch } from '@/app/components/editor/useScoreEditor';
import { type Anchor, heightOf, xOf } from '@/app/components/score/ScoreView/geometry';
import type { DrawnMeasure } from '@/app/components/score/ScoreView/useDrawnScore';
import scoreStyles from '@/app/components/score/score.module.css';
import { useItemText } from '@/app/hooks/useItemText';
import shared from '@/design-system/shared.module.css';
import { useT } from '@/i18n/useT';
import { useOpenProject } from '@/logic/project/projectStore';
import styles from './ScoreDraft.module.css';

/** Room around the symbol for stems, flags and accidentals, in staff line gaps. */
const ROOM = 5;

interface ScoreDraftProps {
  draft: Draft;
  measures: DrawnMeasure[];
  anchors: Anchor[];
}

/** Shows where a new note or rest would go. */
export function ScoreDraft({ draft, measures, anchors }: ScoreDraftProps) {
  const t = useT();
  const text = useItemText();
  const { score } = useOpenProject();
  const measure = measures.find((m) => m.start <= draft.start && draft.start < m.end);
  if (!measure) return null;

  const isRest = draft.kind === 'rest';
  const { midi, alter } = draftPitch(draft, keyAtTick(score, draft.start).fifths);
  const left = xOf(measure, anchors, draft.start);
  const top = heightOf(measure, isRest ? MIDDLE_LINE : draft.place);
  return (
    <>
      <svg
        className={styles.scoreDraft}
        data-testid="score-draft"
        style={{ left, top }}
        width={2 * ROOM * measure.gap}
        height={2 * ROOM * measure.gap}
        viewBox={`${-ROOM} ${-ROOM} ${2 * ROOM} ${2 * ROOM}`}
        aria-hidden="true"
      >
        {isRest ? (
          <DraftRest length={draft.length / SIXTEENTH} />
        ) : (
          <DraftNote length={draft.length / SIXTEENTH} alter={draft.alter} height={draft.place - MIDDLE_LINE} />
        )}
      </svg>
      <strong className={scoreStyles.pitchLabel} style={{ left, top: Math.min(top, measure.top) }} role="status">
        {isRest ? t('ghost.rest') : text.pitch(midi, alter)}
        <span className={shared.visuallyHidden}>, {text.place(draft.start)}</span>
      </strong>
    </>
  );
}
