import { REST_MARKS } from '@claudiamatosa/fortissimo-core/score/edit';
import { keyAtTick } from '@claudiamatosa/fortissimo-core/score/movements';
import { spell } from '@claudiamatosa/fortissimo-core/score/spelling';
import type { Alter, Loudness, Mark, Span } from '@claudiamatosa/fortissimo-core/score/types';
import type { ScoreEditor } from '@/app/components/editor/useScoreEditor';
import { EditorTool } from '@/design-system/components/editor/EditorTool/EditorTool';
import { ToolGroup } from '@/design-system/components/editor/ToolGroup/ToolGroup';
import { useT } from '@/i18n/useT';
import { useOpenProject } from '@/logic/project/projectStore';

const ACCIDENTALS = [
  [-1, 'flat'],
  [0, 'natural'],
  [1, 'sharp'],
] as const;

type Symbol = { mark: Mark } | { loudness: Loudness } | { span: Span };

const marks = (...names: Mark[]) => names.map((mark): Symbol => ({ mark }));
const PAUSES = marks('hold', 'breath');
const GROUPS: [name: 'bowing' | 'ornaments' | 'accents' | 'loudness', symbols: Symbol[]][] = [
  ['bowing', marks('down-bow', 'up-bow', 'pizz', 'arco')],
  ['ornaments', marks('trill', 'short-trill', 'mordent', 'turn', 'tremolo')],
  ['accents', [...marks('accent', 'staccato', 'tenuto'), { span: 'slur' }, ...marks('break')]],
  [
    'loudness',
    [
      ...(['pp', 'p', 'mp', 'mf', 'f', 'ff'] as const).map((loudness) => ({ loudness })),
      { span: 'crescendo' },
      { span: 'diminuendo' },
    ],
  ],
];
/** Printed as words and letters, the same in every language. */
const WORDS: Partial<Record<Mark | Loudness, string>> = {
  pizz: 'pizz.',
  arco: 'arco',
  trill: 'tr',
  pp: 'pp',
  p: 'p',
  mp: 'mp',
  mf: 'mf',
  f: 'f',
  ff: 'ff',
};

/** Symbols for the selected note or rest. Choosing one adds it, and choosing it again removes it. */
export function SymbolTools({ editor }: { editor: ScoreEditor }) {
  const t = useT();
  const { score } = useOpenProject();
  const { item, note, draft } = editor;
  const isLast = note && note.start === score.notes.at(-1)?.start;
  const canAlter = note || draft?.kind === 'note';
  const alter: Alter | undefined = note
    ? spell(note.midi, keyAtTick(score, note.start).fifths, note.alter).alter
    : draft?.alter;

  const stateOf = (symbol: Symbol) => {
    if ('mark' in symbol) {
      const { mark } = symbol;
      return {
        name: mark,
        selected: Boolean(item?.marks?.includes(mark)),
        disabled: !item || (!note && !REST_MARKS.has(mark)),
        onClick: () => editor.toggleMark(mark),
      };
    }
    if ('loudness' in symbol) {
      const { loudness } = symbol;
      return {
        name: loudness,
        selected: note?.loudness === loudness,
        disabled: !note,
        onClick: () => editor.setLoudness(loudness),
      };
    }
    const { span } = symbol;
    return {
      name: span,
      selected: note?.spans?.[span] !== undefined,
      disabled: !note || isLast,
      onClick: () => editor.toggleSpan(span),
    };
  };
  const tool = (symbol: Symbol) => {
    const { name, ...state } = stateOf(symbol);
    const text = WORDS[name as Mark];
    const face = text ? { text } : { icon: name };
    const label = t(`symbol.${name}`);
    // Names start with what the tool shows, for people who press it by saying that.
    return <EditorTool key={name} surface="dark" label={text ? `${text}, ${label}` : label} {...face} {...state} />;
  };

  return (
    <>
      <ToolGroup label={t('panel.pitch')} columns={3}>
        {ACCIDENTALS.map(([value, icon]) => (
          <EditorTool
            key={value}
            surface="dark"
            icon={icon}
            label={t(`accidental.${value}`)}
            selected={alter === value}
            disabled={!canAlter}
            onClick={() => editor.setAccidental(value)}
          />
        ))}
      </ToolGroup>
      <ToolGroup label={t('symbols.pauses')} columns={2}>
        {PAUSES.map(tool)}
      </ToolGroup>
      {GROUPS.map(([name, symbols]) => (
        <ToolGroup key={name} label={t(`symbols.${name}`)}>
          {symbols.map(tool)}
        </ToolGroup>
      ))}
    </>
  );
}
