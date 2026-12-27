import { canStartTriplet, canTie, dotted, tupletAt } from '@claudiamatosa/fortissimo-core/score/edit';
import { VALUES } from '@claudiamatosa/fortissimo-core/score/items';
import { LENGTHS } from '@/app/components/editor/lengths';
import type { ScoreEditor } from '@/app/components/editor/useScoreEditor';
import { EditorTool } from '@/design-system/components/editor/EditorTool/EditorTool';
import { ToolGroup } from '@/design-system/components/editor/ToolGroup/ToolGroup';
import { useT } from '@/i18n/useT';
import { useOpenProject } from '@/logic/project/projectStore';

/** How long the selected note or rest is, or the one being added. */
export function LengthTools({ editor }: { editor: ScoreEditor }) {
  const t = useT();
  const { score } = useOpenProject();
  const { item, note, draft } = editor;
  const at = (draft ?? item)?.start;
  const tuplet = at === undefined ? undefined : tupletAt(score, at);
  // A note in a tuplet keeps its length, so the tuplet still adds up. A new one takes the length of what it replaces.
  const fixed = Boolean(tuplet);
  const real = (draft ?? item)?.length;
  // In a tuplet, the length as it is drawn: a triplet eighth is an eighth.
  const length = tuplet && real ? Math.round((real * tuplet.actual) / tuplet.normal) : real;
  const hasDot = Boolean(VALUES.find(([value]) => value === length)?.[2]);
  const plainLength = hasDot && length !== undefined ? (length * 2) / 3 : length;
  /** Lengths look like what they will change. */
  const isRest = draft ? draft.kind === 'rest' : Boolean(item && !note);
  return (
    <ToolGroup label={t('edit.length')}>
      {LENGTHS.map(([value, icon, restIcon]) => (
        <EditorTool
          key={value}
          surface="dark"
          icon={isRest ? restIcon : icon}
          label={t(`${isRest ? 'restLength' : 'length'}.${value}`)}
          selected={plainLength === value}
          disabled={!length || fixed}
          onClick={() => editor.setLength(value)}
        />
      ))}
      <EditorTool
        surface="dark"
        icon={isRest ? 'rest-dotted' : 'dotted'}
        label={t('edit.dotted')}
        selected={hasDot}
        disabled={!length || fixed || !dotted(length)}
        onClick={editor.toggleDot}
      />
      <EditorTool
        surface="dark"
        icon="tie"
        label={t('edit.tie')}
        selected={Boolean(note?.tied)}
        disabled={!note || !canTie(score, note)}
        onClick={editor.toggleTie}
      />
      <EditorTool
        surface="dark"
        text="3"
        label={t('edit.triplet')}
        selected={tuplet?.actual === 3}
        disabled={!item || (!fixed && !canStartTriplet(score, item))}
        onClick={editor.toggleTriplet}
      />
    </ToolGroup>
  );
}
