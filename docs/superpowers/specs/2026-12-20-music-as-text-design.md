# Reading the music without seeing it

Approved direction (2026-12-20): full note names in Practice, and a text version of the music that everyone can see. Hands-free practice by ear and braille music come later, separately.

## Why

A blind violinist can already use every control in the app with a screen reader and the keyboard, but can't find out what the notes are in Practice. There, the score is one picture named "Full violin score for {title}". The arrow keys choose a note, but only "Bar 3 of 20 · Beat 2" is announced. The editor already announces "A4, quarter note, measure 3, beat 2", and Playing help already works out the finger and string. Practice needs both, and a way to read the whole piece bar by bar, as a sighted player reads the page.

## Goals

- In Practice, choosing a note with Left or Right announces all of it: pitch, length, finger and string, the symbols on it, then the place. The note also plays once, as in the editor.
- A text version of the music, turned on with a switch, replaces the drawn score in Practice. It lists every bar and every note in words, in order. A screen reader can jump through it by heading, and choosing a note starts playback there.
- Sighted teachers, players with low vision and anyone who reads words more easily than notation can use it too.

## Non-goals

- Speaking with a voice of the app's own (speech synthesis). Screen readers already speak, with the voice, speed and braille display chosen by each player.
- Hands-free practice: playing a phrase and waiting for it to be played back. That is option 2, separately.
- Braille music export. That is option 3, separately.
- The text version in Arrange and Compose, where Left and Right already announce each note.
- Pencil marks in the text. They are drawings, with no meaning the app knows.

## Anti-goals

- Announcing each note while the music plays, which would talk over the music.
- A text version so long or slow that a long piece makes Practice slow to open or scroll.

## Constraints

- Figma first: the switch, the text version on Practice (computer, tablet and phone) and the full screen are drawn before they are built (`AGENTS.md`).
- All text in `src/i18n/en.json`, in the teacher voice, with no possessives or human actions for things.
- WCAG 2.2 AAA: 7:1 contrast in Dark and Light, 44 px targets with touch, and the new screen in `e2e/quality.spec.ts`.
- `src/core` doesn't import from `src/app` and has no translations, so it gives facts and `src/app` turns them into words.
- Two violins: the text follows the existing choice in Playing help (and More on phones) of which violins are shown. See "Two violins" below.

## Approaches

1. **Full note names and a text version as page content (chosen).** It builds on what exists: `useItemText`, `fingerings` and the live region in `ScoreReader`. Real headings and lists are what screen readers move through best, and the text is visible to everyone.
2. **Focus on each note of the drawn score.** Dropped: OpenSheetMusicDisplay draws an SVG that was not made for this, a long piece has thousands of notes, screen readers handle such grids poorly, and there's no way to skim by bar or movement.
3. **The app speaks the notes itself.** Dropped: it clashes with the player's screen reader, and belongs with hands-free practice.

The person chose for the text to be visible to everyone, not only to screen readers.

## Design

### What a note says

One description, used both on the score and in the text version, in this order and leaving out what doesn't apply:

> A4, quarter note, open string on the A string, down bow, slur begins, loud, tied to the next

- Pitch, as `usePitchText` writes it in the key at that place.
- Length, as `useItemText` names it, with the tuplet ("in a triplet").
- Finger and string, from `fingerings`, as Playing help shows them ("first finger on the D string", "open string on the A string"). Always said, whatever the Fingers switch is set to: that switch is about what is drawn on the music (my call, after the review).
- Grace notes before it ("after a grace note, B").
- Marks (`symbol.*`), loudness where it changes (`symbol.p` and so on), and spans that begin or end on it ("slur begins", "getting louder ends").
- Tied to the next note.
- On the score, then the place: "bar 3, beat 2". In the text version the bar heading gives the place, so only the beat is added.

Rests say their length and marks: "quarter rest, beat 4".

A function in `src/core/score` collects these facts for one item (`noteFacts(score, item, fingerings)`), and `useItemText` gets a `describeFully` that turns them into words. The editor keeps its shorter announcement.

### On the score

- Left and Right in `ScoreReader` announce `describeFully` of the chosen note in the existing live region, instead of only the place.
- The chosen note plays with `useNoteSound`, which follows the "hear notes" setting.
- While playing, nothing is announced note by note. When playback stops, the live region says where: "Stopped at bar 12, beat 3".
- The accessible name of the score adds a hint: "…Turn on Music as text, under Show, to read every note."

### The switch

- "Music as text", in `ShowSwitches`, so in Playing help on computers and tablets and in More on phones.
- Saved for the whole app in `localStorage`, like the shortcuts setting, because a player who needs it needs it in every song. The other switches in the list are saved with the song. This one has a hint saying it applies to every song.

### The text version

It takes the place of the drawn score inside `ScoreSheet`, in Practice and on the full screen. Its parts:

- A heading for each movement, as the drawn score has (`MovementHeadings`).
- At the start: the key, the time signature and the written speed (`score.bpm`). "D major, 4 beats in a bar, 100 beats a minute." Where the key or time signature changes, the new one before that bar.
- A heading for each bar ("Bar 3"), then:
  - signs at its start: start repeat, first or second ending, segno;
  - a list of its notes and rests, each one a button named with its description;
  - signs at its end: end repeat, double bar, D.C., to Coda and so on (`sign.*`, `jump.*`).
- Pressing a note moves playback there (`goTo`), plays it and marks it as chosen.
- While playing, the note that sounds is highlighted and has `aria-current`. With "Follow the notes" on, it is kept in view. Nothing is announced.
- Left and Right still go to the next and previous note, and move focus with them.

### Two violins

Decided by the person (2026-12-20): with "Both" chosen, each bar has both parts. Under "Bar 3", a list for Violin 1, then a list for Violin 2, each labelled with the violin name (`ViolinName`). Choosing 1 or 2 shows only that part, with no label. Fingers and strings are worked out for the second part too (`fingerings` on `score.other`). Choosing a note in the other part opens that violin (`useViolins().goToOther`), as pressing its staff does on the drawn score. This keeps the existing choice meaningful, with no new control.

New component: `MusicText`, in `src/app/pages/practice/components/score/MusicText`, with a story and a Figma component of the same name.

### Figma

- The "Music as text" switch on the `Show switches` component, with its hint.
- A `Music as text` component: movement heading, start of piece, bar heading, signs, notes, the chosen note and the note that sounds, in Dark and Light.
- Practice with Music as text on, for computer, tablet and phone, and on the full screen, in the Practice group on the Screens page, with arrows and prototype links from the switch.

### Tests

- Unit: `noteFacts` for notes with every kind of fact, rests, tuplets, graces and ties; `describeFully`; `MusicText` (headings, signs, choosing a note, `aria-current`).
- End to end: turn on the switch, read the bar headings, choose a note and check that playback starts from it; Left and Right announce the full description; the switch stays on in another song; the new screen in `quality.spec.ts` in both colour modes.
- `docs/functionality` gets a page on reading the music without seeing it.

## Left to the builder

- Whether Left and Right stop on rests, and how focus moving in the text avoids the same words being announced twice.
- Hiding the "Music as text" switch where `ShowSwitches` is used in the editor.
- How the text version stays fast in long pieces, for example `content-visibility: auto` on each bar. A long fixture should open as fast as the drawn score.
- The exact words, in the teacher voice, checked against `en.json` for what already exists.
- How the text looks, drawn first in Figma with the existing tokens.
