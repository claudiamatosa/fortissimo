import { toMusicXml } from '@claudiamatosa/fortissimo-core/score/musicxml';
import { openViolin } from '@claudiamatosa/fortissimo-core/score/violins';
import { useMemo } from 'react';
import type { Shown } from '@/app/components/score/ViolinChoice/ViolinChoice';
import { shownHelp } from '@/app/helpers/shownHelp';
import { useT } from '@/i18n/useT';
import { useOpenProject, useProjectStore } from '@/logic/project/projectStore';
import { SMALL_SCREEN, useMediaQuery } from '@/shared/hooks/useMediaQuery';

/** Which violins are on the page in Practice, and the music of those. Two staves leave too little of it on a phone. */
export function useShownViolins() {
  const t = useT();
  const { changeSettings } = useProjectStore();
  const { project, score, musicXml } = useOpenProject();
  const isSmall = useMediaQuery(SMALL_SCREEN);
  const { title, settings } = project;
  const { fingers, onlyOpen = false } = settings;
  const open = openViolin(score);
  const isOne = Boolean(score.other) && (onlyOpen || isSmall);
  const one = useMemo(() => {
    if (!isOne) return undefined;
    const { other: _, ...alone } = score;
    return toMusicXml(alone, title, t('violins.name', { violin: open }), shownHelp({ fingers }));
  }, [isOne, score, title, open, fingers, t]);
  return {
    musicXml: one ?? musicXml,
    areTwo: Boolean(score.other),
    /** Both staves are on the page. */
    areBoth: Boolean(score.other) && !isOne,
    shown: (isOne ? open : 'both') satisfies Shown as Shown,
    canShowBoth: !isSmall,
    show: (shown: Shown) =>
      changeSettings(shown === 'both' ? { onlyOpen: false } : { violin: shown, ...(!isSmall && { onlyOpen: true }) }),
  };
}
