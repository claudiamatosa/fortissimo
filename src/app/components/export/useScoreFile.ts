import { partNames } from '@/app/helpers/partNames';
import { useOpenProject } from '@/core/project/projectStore';
import { type Help, toMusicXml } from '@/core/score/musicxml';
import type { Violin } from '@/core/score/types';
import { withViolin } from '@/core/score/violins';
import { useT } from '@/i18n/useT';
import { fileSlug } from '@/shared/text/format';

/** Writes the open score for a file, with or without help for playing it. */
export function useScoreFile() {
  const t = useT();
  const { project, score } = useOpenProject();
  const { title, settings } = project;
  return {
    /** Without the ending. */
    name: `${fileSlug(title)}-${settings.difficulty.toLowerCase()}`,
    /** Both violins, or only one of them. */
    write: (help?: Help, violin?: Violin) => {
      if (!violin) return toMusicXml(score, title, partNames(t, score), help);
      const { other: _, ...alone } = withViolin(score, violin);
      return toMusicXml(alone, title, t('violins.name', { violin }), help);
    },
  };
}
