import { barStart, clickLength, measureAt, meterAt } from '@claudiamatosa/fortissimo-core/score/bars';
import { tupletAt } from '@claudiamatosa/fortissimo-core/score/edit';
import { isNote, VALUES } from '@claudiamatosa/fortissimo-core/score/items';
import { tonicOf } from '@claudiamatosa/fortissimo-core/score/keys';
import type { NoteFacts } from '@claudiamatosa/fortissimo-core/score/noteFacts';
import { TICKS_PER_QUARTER } from '@claudiamatosa/fortissimo-core/score/ticks';
import type { Jump, Key, MeasureSign, Meter, ScoreItem } from '@claudiamatosa/fortissimo-core/score/types';
import { useIntl } from 'react-intl';
import { isJump } from '@/app/components/editor/jumps';
import { useNoteNames } from '@/app/components/editor/useNoteNames';
import { usePitchText } from '@/app/hooks/usePitchText';
import type { MessageId } from '@/i18n/locales';
import { useT } from '@/i18n/useT';
import { useOpenProject } from '@/logic/project/projectStore';

const SIGNS = { '-1': '♭', 0: '', 1: '♯' };
/** What follows a jump back, after its comma. */
const AFTER = { '': undefined, '-al-fine': 'jump.fine', '-al-coda': 'jump.coda' } as const;

/** The first letter in small letters, for words from a label in the middle of a sentence. */
const lower = (words: string, locale: string) => words.charAt(0).toLocaleLowerCase(locale) + words.slice(1);

/** Names for pitches, lengths and places in the score. */
export function useItemText() {
  const t = useT();
  const { score } = useOpenProject();
  const { letter, pitch } = usePitchText();
  const names = useNoteNames();
  const { locale } = useIntl();

  /** In a tuplet, a note is named by how it is drawn: a triplet eighth is an eighth note. */
  const named = (item: ScoreItem, kind: 'length' | 'restLength' | 'value') => {
    const tuplet = tupletAt(score, item.start);
    const drawn = tuplet ? Math.round((item.length * tuplet.actual) / tuplet.normal) : item.length;
    return VALUES.some(([value]) => value === drawn)
      ? t(`${kind}.${drawn}` as MessageId)
      : t(`${kind}.other`, { beats: item.length / TICKS_PER_QUARTER });
  };
  const length = (item: ScoreItem) => named(item, isNote(item) ? 'length' : 'restLength');
  const measure = (position: number) => measureAt(score, position) + 1;
  /** Counted from 1. Inside a tuplet, the beat the note falls in. */
  const beat = (position: number) => {
    const measure = measureAt(score, position);
    const at = (position - barStart(score, measure)) / clickLength(meterAt(score, measure)) + 1;
    return tupletAt(score, position) ? Math.floor(at) : at;
  };
  const tupletName = (actual: number) => t('tuplet.name', { actual: String(actual) });
  const place = (position: number) => {
    const where = { measure: measure(position), beat: beat(position) };
    const tuplet = tupletAt(score, position);
    return tuplet ? t('panel.placeInTuplet', { ...where, name: tupletName(tuplet.actual) }) : t('panel.place', where);
  };
  const describe = (item: ScoreItem) => {
    const details = { length: length(item), place: place(item.start) };
    return isNote(item)
      ? t('announce.note', { pitch: pitch(item.midi, item.alter, item.start), ...details })
      : t('announce.rest', details);
  };
  /** The measures from one position to another. */
  const measures = (from: number, to: number) =>
    measure(from) === measure(to)
      ? t('panel.measure', { measure: measure(from) })
      : t('panel.measures', { from: measure(from), to: measure(to) });
  /** Every part of a note in words, then the place in the score, or only the beat under a heading for its bar. */
  const describeFully = (
    { item, tuplet, place: where, graces, marks, loudness, begins, ends, tied, heldFrom }: NoteFacts,
    at: 'place' | 'beat',
  ) => {
    const where_ = at === 'place' ? place(item.start) : t('announce.beat', { beat: beat(item.start) });
    const parts = [
      ...(isNote(item) ? [pitch(item.midi, item.alter, item.start)] : []),
      lower(length(item), locale),
      ...(tuplet ? [t('announce.inTuplet', { name: tupletName(tuplet) })] : []),
      ...(where ? [t('announce.finger', { finger: String(where.finger), string: where.string })] : []),
      ...(graces.length
        ? [
            t('announce.graces', {
              count: graces.length,
              notes: graces.map((g) => letter(g.midi, g.alter, item.start)).join(', '),
            }),
          ]
        : []),
      ...marks.map((mark) => lower(t(`symbol.${mark}`), locale)),
      ...begins.map((span) => t('announce.begins', { span: lower(t(`symbol.${span}`), locale) })),
      ...ends.map((span) => t('announce.ends', { span: lower(t(`symbol.${span}`), locale) })),
      ...(loudness ? [lower(t(`symbol.${loudness}`), locale)] : []),
      ...(heldFrom ? [t('announce.heldFrom')] : []),
      ...(tied ? [t('announce.tied')] : []),
      where_,
    ];
    return parts.join(', ');
  };
  /** The key, time signature and speed, leaving out what isn't given, as where only one of them changes. */
  const describeStart = ({ key, meter, bpm }: { key?: Key; meter?: Meter; bpm?: number }) => {
    const keyName = (k: Key) => {
      const { letter: at, sign } = tonicOf(k);
      return t(k.minor ? 'key.minor' : 'key.major', { tonic: `${names[at]}${SIGNS[sign]}` });
    };
    return [
      ...(key ? [keyName(key)] : []),
      ...(meter ? [t('announce.meter', { beats: meter.beats, beatType: String(meter.beatType) })] : []),
      ...(bpm ? [t('announce.bpm', { bpm })] : []),
    ].join(', ');
  };
  /** A sign at the start or end of a bar. Jumps back are explained, as on their tool. */
  const sign = (s: MeasureSign) => {
    if (!isJump(s) || s === 'fine' || s === 'to-coda')
      return t(`sign.${s as Exclude<MeasureSign, Exclude<Jump, 'fine' | 'to-coda'>>}`);
    const kind = s.slice(0, 2) as 'dc' | 'ds';
    const after = AFTER[s.slice(2) as keyof typeof AFTER];
    return after ? `${t(`jump.${kind}`)}, ${t(after)}` : t(`jump.${kind}`);
  };
  return {
    letter,
    describeFully,
    describeStart,
    sign,
    pitch,
    length,
    /** Without "note" or "rest". */
    shortLength: (item: ScoreItem) => named(item, 'value'),
    measure,
    measures,
    place,
    describe,
    tupletName,
    beat: (position: number) => t('panel.beat', { beat: beat(position) }),
  };
}
