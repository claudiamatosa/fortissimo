import { type Help, toMusicXml } from '@claudiamatosa/fortissimo-core/score/musicxml';
import type { Violin } from '@claudiamatosa/fortissimo-core/score/types';
import { withViolin } from '@claudiamatosa/fortissimo-core/score/violins';
import { useCreditText } from '@/app/components/credits/PieceCredit/useCreditText';
import { partNames } from '@/app/helpers/partNames';
import { useT } from '@/i18n/useT';
import { pieceOf } from '@/logic/pieces/catalogue';
import { useOpenProject } from '@/logic/project/projectStore';
import { fileSlug } from '@/shared/text/format';

/** Writes the open score for a file, with or without help for playing it. */
export function useScoreFile() {
  const t = useT();
  const { project, score } = useOpenProject();
  const { title, composer, settings, starter } = project;
  const creditOf = useCreditText();
  const piece = pieceOf(starter);
  const credit = piece && creditOf(piece);
  const about = { composer, rights: credit };
  return {
    /** Without the ending. */
    name: `${fileSlug(title)}-${settings.difficulty.toLowerCase()}`,
    /** Where the music comes from, when it is a piece of the app. */
    credit,
    /** Both violins, or only one of them. */
    write: (help?: Help, violin?: Violin) => {
      if (!violin) return toMusicXml(score, title, partNames(t, score), help, about);
      const { other: _, ...alone } = withViolin(score, violin);
      return toMusicXml(alone, title, t('violins.name', { violin }), help, about);
    },
  };
}
