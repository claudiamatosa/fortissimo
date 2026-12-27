import { measureOf } from '@claudiamatosa/fortissimo-core/score/edit';
import { JumpTool } from '@/app/components/editor/JumpTool/JumpTool';
import { JUMPS } from '@/app/components/editor/jumps';
import type { ScoreEditor } from '@/app/components/editor/useScoreEditor';
import { EditorTool } from '@/design-system/components/editor/EditorTool/EditorTool';
import { ToolGroup } from '@/design-system/components/editor/ToolGroup/ToolGroup';
import { useT } from '@/i18n/useT';
import { useOpenProject } from '@/logic/project/projectStore';
import styles from './SignTools.module.css';

const WITH_ICONS = [
  'repeat-start',
  'repeat-end',
  'ending-1',
  'ending-2',
  'double-bar',
  'final-bar',
  'segno',
  'coda',
] as const;

/** Symbols for the measure of the selected note or rest, which say what order to play in. */
export function SignTools({ editor }: { editor: ScoreEditor }) {
  const t = useT();
  const { score } = useOpenProject();
  const { item } = editor;
  const measure = item && measureOf(score, item);
  const signs = measure === undefined ? [] : (score.signs?.[measure] ?? []);
  const stateOf = (sign: (typeof WITH_ICONS)[number] | 'fine' | 'to-coda') => ({
    surface: 'dark' as const,
    label: t(`sign.${sign}`),
    selected: signs.includes(sign),
    disabled: !item,
    onClick: () => editor.toggleSign(sign),
  });
  return (
    <ToolGroup label={t('repeats.repeats')}>
      {WITH_ICONS.map((sign) => (
        <EditorTool key={sign} icon={sign} {...stateOf(sign)} />
      ))}
      {(['dc', 'ds'] as const).map((kind) => (
        <JumpTool key={kind} kind={kind} measure={measure} signs={signs} onChoose={editor.toggleSign} />
      ))}
      <EditorTool text={JUMPS.fine} {...stateOf('fine')} />
      <span className={styles.wide}>
        <EditorTool text={JUMPS['to-coda']} {...stateOf('to-coda')} />
      </span>
    </ToolGroup>
  );
}
