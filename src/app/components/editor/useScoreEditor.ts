import { barStart, measureAt, totalLength } from '@claudiamatosa/fortissimo-core/score/bars';
import {
  addMeasure,
  atPitch,
  dotted,
  type Edit,
  endSpanAt,
  joinMovement,
  measureOf,
  moveSpanEnd,
  moveSpanStart,
  moveTo,
  nameMovement,
  place,
  playLaterLike,
  remove,
  removeMeasure,
  removeTuplet,
  setFinger,
  setLength,
  setLoudness,
  setPitch,
  setString,
  startMovement,
  startSpanAt,
  startTriplet,
  toggleMark,
  toggleSign,
  toggleSpan,
  toggleTie,
  tupletAt,
} from '@claudiamatosa/fortissimo-core/score/edit';
import { endOf, isNote, itemAt, itemsOf } from '@claudiamatosa/fortissimo-core/score/items';
import { keyAtTick } from '@claudiamatosa/fortissimo-core/score/movements';
import { leavesRecording } from '@claudiamatosa/fortissimo-core/score/performance';
import { isPlayable, pitchAt, shiftPitch, spell, staffPlace } from '@claudiamatosa/fortissimo-core/score/spelling';
import { canPlayOn, isOpenNote } from '@claudiamatosa/fortissimo-core/score/strings';
import { SIXTEENTH } from '@claudiamatosa/fortissimo-core/score/ticks';
import type {
  Alter,
  Finger,
  Loudness,
  Mark,
  MeasureSign,
  Score,
  ScoreItem,
  Span,
  Violin,
  ViolinString,
  WrittenNote,
} from '@claudiamatosa/fortissimo-core/score/types';
import { openViolin } from '@claudiamatosa/fortissimo-core/score/violins';
import { MIDDLE_LINE, placeNear } from '@claudiamatosa/fortissimo-core/score/write';
import { useState } from 'react';
import { useNoteSound } from '@/app/hooks/useNoteSound';
import { useT } from '@/i18n/useT';
import { isShortEnough } from '@/logic/project/longest';
import { useOpenProject, useProjectStore } from '@/logic/project/projectStore';

/** A note or rest that is being placed but is not in the score yet. */
export interface Draft {
  kind: 'note' | 'rest';
  start: number;
  length: number;
  /** Height on the staff, as in staffPlace. */
  place: number;
  /** Chosen accidental. Without one, the key decides. */
  alter?: Alter;
  /** Where the note that was just written begins, while keys still change it, and which violin has it. */
  last?: number;
  violin?: Violin;
}

/** These end a measure without changing what comes next. */
const BAR_LINES: ReadonlySet<MeasureSign> = new Set<MeasureSign>(['double-bar', 'final-bar']);

/** Keys move notes by an eighth, or by a sixteenth where the note needs it. */
export const stepFor = ({ start, length }: { start: number; length: number }) =>
  length % (2 * SIXTEENTH) || start % (2 * SIXTEENTH) ? SIXTEENTH : 2 * SIXTEENTH;

export function draftPitch({ place, alter }: Draft, fifths: number) {
  const inKey = pitchAt(place, fifths);
  return alter === undefined ? inKey : { midi: inKey.midi - inKey.alter + alter, alter };
}

/** In half steps. */
const OCTAVE = 12;

interface EditorOptions {
  /** Notes aren't heard one by one while the music plays. */
  playing?: boolean;
  /** Starts ready for the first note, as on an empty page. */
  writing?: boolean;
}

/** Everything the panels, keyboard and dragging can do to the score. */
export function useScoreEditor({ playing = false, writing = false }: EditorOptions = {}) {
  const t = useT();
  const { changeScore, changeSettings, ...store } = useProjectStore();
  const { project, score, written } = useOpenProject();
  const play = useNoteSound();
  const follows = Boolean(project.settings.followScore);
  /** The key signature where a note is, which changes from one movement to the next. */
  const fifthsAt = (at: number) => keyAtTick(score, at).fifths;
  const [position, setPosition] = useState<number>();
  /** Counts choices, so that choosing the same note again can be told apart from not choosing. */
  const [choices, setChoices] = useState(0);
  const [draft, setDraft] = useState<Draft | undefined>(() =>
    writing ? { kind: 'note', start: 0, length: 4 * SIXTEENTH, place: MIDDLE_LINE } : undefined,
  );
  /** The slur or hairpin whose ends are being changed, on the selected note. */
  const [opened, setOpened] = useState<Span>();
  /** A string chosen for the selected note is also for later ones of the same pitch. */
  const [laterToo, setLaterToo] = useState(false);
  const [message, setMessage] = useState<string>();
  /** A heading was chosen, and the name box hasn't taken the cursor yet. */
  const [wantsName, setWantsName] = useState(false);
  /** The last change moved the score away from the recording. */
  const [offersBacking, setOffersBacking] = useState(false);
  const item = draft || position === undefined ? undefined : itemAt(score, position);
  const note = item && isNote(item) ? item : undefined;
  const span = opened && note?.spans?.[opened] !== undefined ? opened : undefined;
  /** The tuplet the selected item is in: its place and length stay as written. */
  const tuplet = item && tupletAt(score, item.start);
  const measureHere = item && measureOf(score, item);
  /** The movement that starts at the bar of the selected note or rest. */
  const movementHere = score.movements?.find((m) => m.measure === measureHere);

  /** What an edit cost the notes around it. */
  const cost = ({ removed, shortened }: Edit) => {
    if (removed && shortened) return t('message.removedAndShortened', { removed, shortened });
    if (removed) return t('message.removed', { count: removed });
    return shortened ? t('message.shortened', { count: shortened }) : undefined;
  };
  const apply = (edit: Edit, text?: string, leavesRecording = false, keeps?: Span) => {
    if (edit.score === score) return;
    changeScore(edit.score, edit.moved);
    setPosition(edit.at);
    setOpened(keeps);
    setMessage(text ?? cost(edit));
    setOffersBacking(leavesRecording && !follows);
  };
  const hear = (midi: number) => {
    if (!playing) play(midi);
  };

  /** Only a song that is written here can get longer, and only as long as can be kept. */
  const canGrow = (from: Score) => written && isShortEnough({ ...from, measures: from.measures + 1 });
  /** The score with measures up to a position, as far as that is possible. */
  const grow = (from: Score, until: number) => {
    let next = from;
    while (totalLength(next) < until && canGrow(next)) next = addMeasure(next).score;
    return next;
  };

  /** Writes a note, or a rest without a line of the staff, and goes to where the next one starts. */
  const write = (from: Draft, line?: number, moveOn = true) => {
    const { start, length } = from;
    const pitch = line === undefined ? undefined : draftPitch({ ...from, place: line }, fifthsAt(start));
    const end = start + length;
    const edit = place(grow(score, end), { start, length, ...pitch });
    // One more measure, so that there is a place for the next note.
    const longer = grow(edit.score, end + 1);
    const isFull = end >= totalLength(longer);
    const text = isFull && written ? t('message.full') : pitch ? undefined : t('message.restAdded');
    apply({ ...edit, score: longer }, cost(edit) ?? text);
    setDraft({
      ...from,
      place: line ?? from.place,
      last: pitch && start,
      violin: openViolin(score),
      start: moveOn && !isFull ? end : start,
    });
    if (pitch) hear(pitch.midi);
  };
  /** The note that was just written, which keys still change. */
  const last =
    draft?.last === undefined || draft.violin !== openViolin(score)
      ? undefined
      : score.notes.find((n) => n.start === draft.last);
  const changeLast = (pitch: { midi: number; alter: Alter }) => {
    if (!draft || !last || !isPlayable(pitch.midi) || pitch.midi === last.midi) return;
    apply(setPitch(score, last, pitch));
    setDraft({ ...draft, place: staffPlace(pitch.midi, fifthsAt(draft.start), pitch.alter) });
    hear(pitch.midi);
  };
  /** The measure that the buttons for measures are about. */
  const measure = measureAt(score, draft?.last ?? draft?.start ?? item?.start ?? totalLength(score) - 1);
  const changeMeasures = (edit: Edit) => {
    apply(edit);
    if (draft) setDraft({ ...draft, start: edit.at, last: undefined });
  };

  const select = (next?: number) => {
    setPosition(next);
    setChoices((count) => count + 1);
    setOpened(undefined);
    setLaterToo(false);
    setMessage(undefined);
  };
  /** Plays later notes of the same pitch like this one, and says how many that changed. */
  const applyLater = (edit: Edit, before?: WrittenNote) => {
    const now = edit.score.notes.find((n) => n.start === edit.at)!;
    const later = playLaterLike(edit.score, now, before);
    const count = later.score.notes.filter((n, i) => n !== edit.score.notes[i]).length;
    apply(later, count ? t('message.laterToo', { count }) : undefined);
  };

  /** A change to the movements, which moves no notes. */
  const applyMovements = (next: Score, text?: string) =>
    item && apply({ score: next, at: item.start, removed: 0, shortened: 0 }, text);

  return {
    item,
    note,
    choices,
    wantsName,
    /** The name box has the cursor, so it doesn't take it again when it is shown again. */
    nameTaken: () => setWantsName(false),
    movementHere,
    startMovement: () => {
      if (measureHere === undefined) return;
      applyMovements(startMovement(score, measureHere), t('message.movementStarted', { measure: measureHere + 1 }));
    },
    renameMovement: (title: string) => {
      if (movementHere) applyMovements(nameMovement(score, movementHere.measure, title));
    },
    joinMovement: () => {
      if (movementHere) applyMovements(joinMovement(score, movementHere.measure), t('message.movementJoined'));
    },
    /** Selects the start of a movement, for its name to be typed. */
    nameMovement: (measure: number) => {
      select(barStart(score, measure));
      setWantsName(true);
    },
    span,
    tuplet,
    draft,
    message,
    offersBacking: Boolean(message) && offersBacking,
    /** Rearranges the recordings to match the score. */
    adjustBacking: () => {
      changeSettings({ followScore: true });
      setMessage(t('message.adjusted'));
      setOffersBacking(false);
    },
    select,
    /** Shows a message about a change made elsewhere, with undo. */
    say: (text: string) => {
      setMessage(text);
      setOffersBacking(false);
    },

    /** Goes to the next or previous note or rest. */
    selectNext: (by: 1 | -1) => {
      const items = itemsOf(score);
      const now = item ? items.indexOf(items.find((i) => i.start === item.start)!) : by > 0 ? -1 : items.length;
      const next = items[now + by];
      if (next) select(next.start);
    },

    /** Moves the selected item by lines and spaces, and to another place in time. */
    move: (steps: number, start: number) => {
      if (!item) return;
      const pitch = note && steps ? shiftPitch(note, steps, fifthsAt(note.start)) : undefined;
      if (note && pitch && pitch.midi !== note.midi) hear(pitch.midi);
      const moved: ScoreItem = note && pitch ? atPitch(note, pitch) : item;
      if (start !== item.start) apply(moveTo(score, moved, start));
      else if (note && pitch && pitch.midi !== note.midi) apply(setPitch(score, note, pitch));
    },
    moveInTime: (by: 1 | -1) => {
      if (!item) return;
      const edit = moveTo(score, item, item.start + by * stepFor(item));
      if (edit.at !== item.start) apply(edit);
    },

    /** Turns the tuplet of the selected item into plain notes, as long as they are drawn. */
    removeTuplet: () => {
      if (tuplet) apply(removeTuplet(score, tuplet));
    },
    /** Makes three out of the selected item, or one plain note after another out of a triplet. */
    toggleTriplet: () => {
      if (tuplet) apply(removeTuplet(score, tuplet));
      else if (item) apply(startTriplet(score, item), t('message.triplet'));
    },

    setLength: (length: number) => {
      if (draft) setDraft({ ...draft, length });
      else if (item && item.length !== length) apply(setLength(score, item, length));
    },
    toggleDot: () => {
      const length = dotted((draft ?? item)!.length);
      if (!length) return;
      if (draft) setDraft({ ...draft, length });
      else apply(setLength(score, item!, length));
    },
    setAccidental: (alter: Alter) => {
      if (draft) return setDraft({ ...draft, alter: draft.alter === alter ? undefined : alter });
      if (!note) return;
      const now = spell(note.midi, fifthsAt(note.start), note.alter);
      const midi = note.midi - now.alter + alter;
      if (now.alter === alter || !isPlayable(midi)) return;
      apply(setPitch(score, note, { midi, alter }));
      hear(midi);
    },
    toggleTie: () => note && apply(toggleTie(score, note)),
    remove: () => note && apply(remove(score, note), t('message.deleted')),

    toggleMark: (mark: Mark) => {
      if (!item) return;
      const leaves = !item.marks?.includes(mark) && (mark === 'hold' || mark === 'break');
      apply(
        toggleMark(score, item, mark),
        leaves ? t(follows ? 'message.follows' : 'message.pause') : undefined,
        leaves,
      );
    },
    setFinger: (finger: Finger | undefined) => {
      if (!note || (finger === 0 && !isOpenNote(note.midi))) return;
      apply(setFinger(score, note, finger));
    },
    setString: (string: ViolinString | undefined) => {
      if (!note || (string && !canPlayOn(string, note.midi))) return;
      const edit = setString(score, note, string);
      if (laterToo) applyLater(edit, note);
      else apply(edit);
    },
    laterToo,
    changeLaterToo: (on: boolean) => {
      setLaterToo(on);
      if (on && note) applyLater({ score, at: note.start, removed: 0, shortened: 0 });
    },
    setLoudness: (loudness: Loudness) => {
      if (!note) return;
      const isNew = note.loudness !== loudness;
      const text = isNew ? t('message.loudness', { name: t(`symbol.${loudness}`) }) : undefined;
      apply(setLoudness(score, note, loudness), text);
    },
    toggleSpan: (span: Span) => {
      if (!note) return;
      const isNew = note.spans?.[span] === undefined;
      // A new one covers two notes, so its ends are shown to be moved.
      apply(toggleSpan(score, note, span), isNew ? t('message.span') : undefined, false, isNew ? span : undefined);
    },
    openSpan: setOpened,
    moveSpanStart: (span: Span, by: 1 | -1) =>
      note && apply(moveSpanStart(score, note, span, by), undefined, false, span),
    moveSpanEnd: (span: Span, by: 1 | -1) => note && apply(moveSpanEnd(score, note, span, by), undefined, false, span),
    startSpanAt: (span: Span, start: number) =>
      note && apply(startSpanAt(score, note, span, start), undefined, false, span),
    endSpanAt: (span: Span, start: number) =>
      note && apply(endSpanAt(score, note, span, start), undefined, false, span),

    toggleSign: (sign: MeasureSign) => {
      if (!item) return;
      const edit = toggleSign(score, item, sign);
      const isNew = edit.score.signs?.[measureOf(score, item)]?.includes(sign);
      const leaves = Boolean(isNew) && leavesRecording(edit.score) && !BAR_LINES.has(sign);
      apply(edit, leaves ? t(follows ? 'message.follows' : 'message.order') : undefined, leaves);
    },

    /** Starts placing notes or rests, until stopAdding. At a place someone was just sent to, the message stays. `line` is where on the staff it begins. */
    startAdding: (kind: Draft['kind'], at?: number, line?: number) => {
      if (draft?.kind === kind && at === undefined) return;
      if (at === undefined) setMessage(undefined);
      setDraft({
        kind,
        start: at ?? draft?.start ?? item?.start ?? score.notes[0]?.start ?? 0,
        length: draft?.length ?? (item && dotted(item.length) ? item.length : 4 * SIXTEENTH),
        place: line ?? draft?.place ?? (note ? staffPlace(note.midi, fifthsAt(note.start), note.alter) : MIDDLE_LINE),
      });
    },
    moveDraft: (to: Partial<Pick<Draft, 'start' | 'place'>>) => {
      if (!draft) return;
      const next = { ...draft, ...to };
      const total = totalLength(score);
      if (next.start < 0 || next.start >= total || !isPlayable(draftPitch(next, fifthsAt(next.start)).midi)) return;
      if (next.start !== draft.start || next.place !== draft.place) setDraft({ ...next, last: undefined });
    },
    /** Writes the draft into the score and stays ready for another, which can start where this one ends. */
    addDraft: (moveOn = false) => {
      if (draft) write(draft, draft.kind === 'rest' ? undefined : draft.place, moveOn);
    },
    /** Writes a letter, counted from C, in the octave nearest to the note before. Without one, a rest. */
    writeNext: (letter?: number) => {
      if (!draft) return;
      // Pressing the staff stays at the note it wrote, so a letter goes after that one.
      const from = last?.start === draft.start ? { ...draft, start: endOf(last) } : draft;
      const before = score.notes.findLast((n) => n.start < from.start);
      const near = before ? staffPlace(before.midi, fifthsAt(before.start), before.alter) : MIDDLE_LINE;
      write(from, letter === undefined ? undefined : placeNear(letter, near, fifthsAt(from.start)));
      // A sharp or flat is for one letter. Pressing the staff shows it on the next note, so there it stays on.
      setDraft((now) => now && { ...now, alter: undefined });
    },
    /** A note was just written, so the next two change it. */
    canChangeLast: Boolean(last),
    /** By lines and spaces, or by octaves. */
    moveLast: (steps: 1 | -1, byOctave = false) => {
      if (!last) return;
      // An octave away, the same note keeps its sharp or flat.
      const { alter } = spell(last.midi, fifthsAt(last.start), last.alter);
      changeLast(
        byOctave ? { midi: last.midi + steps * OCTAVE, alter } : shiftPitch(last, steps, fifthsAt(last.start)),
      );
    },
    /** By a half step. */
    bendLast: (by: 1 | -1) => {
      if (!last) return;
      const midi = last.midi + by;
      // The same letter where that is possible, such as F to F sharp.
      const same = spell(last.midi, fifthsAt(last.start), last.alter).alter + by;
      changeLast({ midi, alter: Math.abs(same) <= 1 ? (same as Alter) : spell(midi, by).alter });
    },
    /** Takes away what is before the place for the next note, and goes back to it. */
    back: () => {
      if (!draft) return;
      const before = itemsOf(score).findLast((i) => i.start < draft.start);
      if (!before) return;
      if (isNote(before)) apply(remove(score, before));
      setDraft({ ...draft, start: before.start, last: undefined });
    },

    canChangeMeasures: written,
    /** After the one where the selected or the next note is. */
    addMeasure: canGrow(score) ? () => changeMeasures(addMeasure(score, measure)) : undefined,
    removeMeasure: score.measures > 1 ? () => changeMeasures(removeMeasure(score, measure)) : undefined,
    stopAdding: () => {
      setDraft(undefined);
      setMessage(undefined);
    },

    undo: () => {
      store.undo();
      setLaterToo(false);
      setMessage(undefined);
    },
    redo: () => {
      store.redo();
      setLaterToo(false);
      setMessage(undefined);
    },
  };
}

export type ScoreEditor = ReturnType<typeof useScoreEditor>;
