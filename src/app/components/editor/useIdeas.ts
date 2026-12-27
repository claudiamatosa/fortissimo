import { measureAt } from '@claudiamatosa/fortissimo-core/score/bars';
import { endOf } from '@claudiamatosa/fortissimo-core/score/items';
import { TICKS_PER_QUARTER } from '@claudiamatosa/fortissimo-core/score/ticks';
import type { WrittenNote } from '@claudiamatosa/fortissimo-core/score/types';
import { useIdeaSound } from '@/app/components/editor/useIdeaSound';
import type { ScoreEditor } from '@/app/components/editor/useScoreEditor';
import { useT } from '@/i18n/useT';
import { deleteIdea, keepMeasures, putIdea, renameIdea } from '@/logic/project/ideas';
import { type Idea, type KeptChange, nextIdea } from '@/logic/project/kept';
import { MOST_IDEAS } from '@/logic/project/limits';
import { useOpenProject, useProjectStore } from '@/logic/project/projectStore';

/** One idea as it is shown in the list. */
export interface ListedIdea {
  id: number;
  name: string;
  notes: WrittenNote[];
  seconds: number;
  isPlaying: boolean;
}

interface IdeasOptions {
  editor: ScoreEditor;
  /** The measures that repeat, which are marked on the page. `until` is the first one after them. */
  marked?: { from: number; until: number };
  /** Before an idea plays, as the song and an idea are never heard together. */
  onPlay: () => void;
}

/** The ideas that are kept with the open song, and what can be done with them. */
export function useIdeas({ editor, marked, onPlay }: IdeasOptions) {
  const t = useT();
  const { changeKept } = useProjectStore();
  const { score, ideas } = useOpenProject();
  const sound = useIdeaSound();
  const nameOf = ({ id, name }: Pick<Idea, 'id' | 'name'>) => name ?? t('ideas.name', { number: id });

  const change = (by: KeptChange, text: string) => {
    const result = changeKept(by);
    editor.stopAdding();
    editor.select(undefined);
    const why = {
      tooLong: () => t('ideas.tooLong'),
      tooMany: () => t('ideas.tooMany', { most: MOST_IDEAS }),
      noRoom: () => t('ideas.noRoom'),
    };
    editor.say(result === 'done' ? text : why[result]());
  };

  const lastNote = score.notes.at(-1);
  const end = lastNote ? measureAt(score, endOf(lastNote) - 1) + 1 : 0;
  const at = editor.item?.start;
  const chosen = at === undefined ? undefined : measureAt(score, at);
  // What is marked to repeat, or else from the selected measure to the last note.
  const measures = marked ?? (chosen !== undefined && chosen < end ? { from: chosen, until: end } : undefined);
  /** Where an idea goes: the selected measure, or after the last note. */
  const measure = chosen ?? end;

  return {
    list: ideas.map((idea): ListedIdea => {
      const { notes } = idea.kept.score;
      const ticks = notes.length ? endOf(notes.at(-1)!) : 0;
      return {
        id: idea.id,
        name: nameOf(idea),
        notes,
        seconds: (ticks * 60) / (TICKS_PER_QUARTER * score.bpm),
        isPlaying: sound.playing === idea.id,
      };
    }),
    measure,
    stop: sound.stop,
    toggle: ({ id }: ListedIdea) => {
      onPlay();
      sound.toggle(ideas.find((idea) => idea.id === id)!);
    },
    put: ({ id, name }: ListedIdea) => change(putIdea(id, measure), t('ideas.isIn', { name, measure: measure + 1 })),
    rename: ({ id }: ListedIdea, name: string) => {
      changeKept(renameIdea(id, name === t('ideas.name', { number: id }) ? '' : name));
    },
    remove: ({ id, name }: ListedIdea) => {
      if (sound.playing === id) sound.stop();
      change(deleteIdea(id), t('endings.deleted', { name }));
    },
    /** The measures that can be kept, the last one included, both counted from 1. */
    keep: measures && {
      from: measures.from + 1,
      to: measures.until,
      now: () =>
        change(keepMeasures(measures.from, measures.until), t('ideas.kept', { name: nameOf({ id: nextIdea(ideas) }) })),
    },
  };
}

export type IdeaList = ReturnType<typeof useIdeas>;
