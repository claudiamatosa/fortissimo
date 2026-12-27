import type { Violin } from '@claudiamatosa/fortissimo-core/score/types';
import { Choice } from '@/design-system/components/forms/Choice/Choice';
import { useT } from '@/i18n/useT';

/** One of two violins, or both of them. */
export type Shown = Violin | 'both';

interface ViolinChoiceProps {
  value: Shown;
  onChange: (shown: Shown) => void;
  /** There is no room for both on a phone. */
  withBoth?: boolean;
  surface?: 'paper' | 'dark';
  className?: string;
}

/** Which violins to show or print, in a song with two. */
export function ViolinChoice({ value, onChange, withBoth = true, surface, className }: ViolinChoiceProps) {
  const t = useT();
  const options = [1, 2].map((violin) => ({ value: String(violin), label: t('violins.name', { violin }) }));
  if (withBoth) options.push({ value: 'both', label: t('violins.both') });
  return (
    <Choice
      label={t('violins.title')}
      surface={surface}
      className={className}
      options={options}
      value={String(value)}
      onChange={(next) => onChange(next === 'both' ? next : next === '2' ? 2 : 1)}
    />
  );
}
