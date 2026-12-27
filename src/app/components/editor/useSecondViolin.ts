import type { Violin } from '@claudiamatosa/fortissimo-core/score/types';
import { addSecond } from '@claudiamatosa/fortissimo-core/score/violins';
import { MIDDLE_LINE } from '@claudiamatosa/fortissimo-core/score/write';
import type { ScoreEditor } from '@/app/components/editor/useScoreEditor';
import { useViolins } from '@/app/hooks/useViolins';
import { useT } from '@/i18n/useT';
import { useOpenProject, useProjectStore } from '@/logic/project/projectStore';
import { removeSecondViolin } from '@/logic/project/second';

/** To write at once, after a button that isn't part of the music. */
const goToScore = () => document.querySelector<HTMLElement>('[data-score-keys]')?.focus({ preventScroll: true });

/** The violins of a song that is written here, where the second one can be added and removed. */
export function useSecondViolin(editor: ScoreEditor) {
  const t = useT();
  const { changeScore, changeSettings, changeKept } = useProjectStore();
  const { score } = useOpenProject();
  const violins = useViolins();
  return {
    ...violins,
    choose: (violin: Violin) => {
      violins.choose(violin);
      if (editor.draft) goToScore();
    },
    /** An empty staff under the first one, ready for the first note. */
    add: () => {
      changeScore(addSecond(score));
      changeSettings({ violin: 2, muted: [] });
      editor.startAdding('note', 0, MIDDLE_LINE);
      editor.say(t('violins.added'));
      goToScore();
    },
    remove: () => {
      changeKept(removeSecondViolin);
      editor.stopAdding();
      editor.select(undefined);
      editor.say(t('violins.removed'));
      goToScore();
    },
  };
}
