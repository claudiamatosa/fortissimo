import { barStart, measureAt } from '@claudiamatosa/fortissimo-core/score/bars';
import { scoreFrom } from '@claudiamatosa/fortissimo-core/score/edit';
import { endOf } from '@claudiamatosa/fortissimo-core/score/items';
import { bpmAt } from '@claudiamatosa/fortissimo-core/score/tempo';
import { TICKS_PER_QUARTER } from '@claudiamatosa/fortissimo-core/score/ticks';
import type { Violin, WrittenNote } from '@claudiamatosa/fortissimo-core/score/types';
import { openViolin, withViolin } from '@claudiamatosa/fortissimo-core/score/violins';
import type { ScoreEditor } from '@/app/components/editor/useScoreEditor';
import { useT } from '@/i18n/useT';
import {
  chooseEnding,
  deleteEnding,
  endingToIdea,
  keepEnding,
  renameEnding,
  tryAnother,
} from '@/logic/project/endings';
import type { KeptChange } from '@/logic/project/kept';
import { MOST_ENDINGS } from '@/logic/project/limits';
import { useOpenProject, useProjectStore } from '@/logic/project/projectStore';

/** One ending as it is shown in the list. */
export interface ListedEnding {
  id: number;
  name: string;
  /** Empty for one where nothing was written yet. Places count from its beginning. */
  notes: WrittenNote[];
  seconds: number;
  /** It is in the score. */
  isChosen: boolean;
}

/** The endings of the open song, and what can be done with them. */
export function useEndings(editor: ScoreEditor) {
  const t = useT();
  const { changeKept } = useProjectStore();
  const { score, endings } = useOpenProject();
  const nameOf = ({ id, name }: { id: number; name?: string }) => name ?? t('endings.name', { number: id });

  /** An ending with two violins becomes two ideas, as an idea is one tune. */
  const ofViolin = (name: string, violin?: Violin) => (violin ? t('endings.ofViolin', { name, violin }) : name);

  const change = (by: KeptChange, text: string) => {
    const result = changeKept(by);
    editor.stopAdding();
    editor.select(undefined);
    const why = result === 'tooMany' ? t('endings.tooMany', { most: MOST_ENDINGS }) : t('endings.tooLong');
    editor.say(result === 'done' ? text : why);
    return result === 'done';
  };
  const list = endings?.list.map((ending): ListedEnding => {
    const music = withViolin(ending.kept?.score ?? scoreFrom(score, endings.measure), openViolin(score));
    // The open violin can still be empty where the other one isn't.
    const notes = music.notes.length ? music.notes : (music.other?.notes ?? []);
    const ticks = notes.length ? endOf(notes.at(-1)!) : 0;
    const seconds = (ticks * 60) / (TICKS_PER_QUARTER * bpmAt(score, endings.measure));
    return { id: ending.id, name: nameOf(ending), notes, seconds, isChosen: ending.id === endings.chosen };
  });
  const chosen = list?.find((ending) => ending.isChosen);
  const at = editor.item?.start ?? editor.draft?.start;
  // After the first time, every ending begins where the first did.
  const from = endings?.measure ?? (at === undefined ? undefined : measureAt(score, at));

  return {
    list: list ?? [],
    chosen,
    /** The measure they begin at, counted from 0. */
    measure: endings?.measure,
    /** Not before it is known where, and there is something to keep. */
    tryAnother:
      from === undefined || !(score.notes.length || score.other?.notes.length) || (chosen && !chosen.notes.length)
        ? undefined
        : () => {
            const number = Math.max(1, ...(endings?.list.map((e) => e.id) ?? [])) + 1;
            if (change(tryAnother(from), t('endings.tried', { name: nameOf({ id: number }), measure: from + 1 })))
              editor.startAdding('note', barStart(score, from));
          },
    choose: ({ id, name }: ListedEnding) => change(chooseEnding(id), t('endings.chosen', { name })),
    rename: ({ id }: ListedEnding, name: string) => {
      const isNumber = name === t('endings.name', { number: id });
      changeKept(renameEnding(id, isNumber ? '' : name));
    },
    remove: ({ name }: ListedEnding) => change(deleteEnding, t('endings.deleted', { name })),
    makeIdea: ({ name }: ListedEnding) =>
      change(
        endingToIdea((violin) => ofViolin(name, violin)),
        t('endings.madeIdea', { name }),
      ),
    keep: ({ name }: ListedEnding) =>
      change(
        keepEnding((ending, violin) => ofViolin(nameOf(ending), violin)),
        t('endings.kept', { name }),
      ),
  };
}

export type EndingList = ReturnType<typeof useEndings>;
