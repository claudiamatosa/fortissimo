import type { ScoreChange, SymbolName } from '@claudiamatosa/fortissimo-core/score/describe';
import { isNote } from '@claudiamatosa/fortissimo-core/score/items';
import type { ScoreItem, ViolinString } from '@claudiamatosa/fortissimo-core/score/types';
import { isJump, JUMPS } from '@/app/components/editor/jumps';
import { useItemText } from '@/app/hooks/useItemText';
import { useT } from '@/i18n/useT';

const isString = (name: SymbolName): name is `string-${ViolinString}` => name.startsWith('string-');

/** Says what one change did, and in which measure. */
export function useChangeText() {
  const t = useT();
  const text = useItemText();
  const name = (item: ScoreItem) => (isNote(item) ? text.pitch(item.midi, item.alter) : t('edit.rest'));

  const symbol = (name: SymbolName) => {
    if (name === 'tie') return t('change.tie');
    if (isString(name)) return t('string.name', { string: name.slice('string-'.length) });
    return t(`symbol.${name}`);
  };

  const what = (change: ScoreChange) => {
    switch (change.kind) {
      case 'pitch':
        return t('change.pitch', { from: name(change.from), to: name(change.to) });
      case 'length':
      case 'moved':
      case 'added':
      case 'deleted':
        return t(`change.${change.kind}`, { name: name(change.item) });
      case 'symbol':
        return t(change.on ? 'change.added' : 'change.removed', {
          name: symbol(change.symbol),
        });
      case 'ends':
        return t('change.ends', { name: t(`symbol.${change.span}`) });
      case 'sign': {
        const { sign } = change;
        return t(change.on ? 'change.added' : 'change.removed', {
          name: isJump(sign) ? JUMPS[sign] : t(`sign.${sign}`),
        });
      }
      case 'tuplet':
        return t(change.on ? 'change.tupletOn' : 'change.tupletOff', { name: text.tupletName(change.actual) });
      case 'movement':
        return t(`change.movement.${change.how}`);
      case 'other':
        return t('change.other');
    }
  };
  return (change: ScoreChange) => t('change.place', { what: what(change), measure: text.measure(change.at) });
}
