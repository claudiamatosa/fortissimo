# Music as text Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A blind violinist can read every note of a piece in Practice: full note names on the drawn score, and a visible text version of the music that replaces it.

**Architecture:** `src/core/score` collects the facts of each note and the signs of each bar, without words. `src/app/hooks/useItemText` turns them into words. `ScoreReader` announces them on the drawn score, and a new `MusicText` component lists them bar by bar in place of `ScoreView` when an app-wide switch is on.

**Tech Stack:** React, TypeScript, CSS modules, React Intl (`src/i18n/en.json`), Vitest with Testing Library, Playwright with axe, Figma MCP.

**Spec:** `docs/superpowers/specs/2026-12-20-music-as-text-design.md`

## Global Constraints

- Figma first: draw each new screen, state and text there before building it, and compare the result with the drawing before calling a task done (`AGENTS.md`).
- All text in `src/i18n/en.json`, in the teacher voice (`cm-writing-as-the-violin-teacher`), with no possessives or human actions for things. Note lengths use the existing British names (`length.960` is "Crotchet").
- `src/core` never imports from `src/app` and has no translations.
- WCAG 2.2 AAA: 7:1 contrast in Dark and Light, targets of at least 44 px with `pointer: coarse`, a button's accessible name includes the words it shows.
- Code finds elements by `data-` attributes; tests by role, text or test ID.
- One component per folder, with its CSS module and a story; `src/stories/stories.test.tsx` renders every story.
- Nothing is announced note by note while the music plays.
- The text always says the finger and string, whatever the Fingers switch is set to.
- Before every push: `npm run format`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run e2e`, each with exit code 0. Never push in the same script as the checks.

## Review Focus

1. **A bar with no written notes** (silence between notes, or an empty bar at the end): the bar still has its heading and lists its rests, from `itemsOf`. Test in Task 5.
2. **A note too low for a violin, or with no fingering**: the description leaves out the finger and string and says the rest. Tests in Tasks 2 and 3.
3. **A long piece** (400 bars): the text version renders without a long task, with one pass over the items rather than one per bar. Test in Task 5.
4. **Turning the switch on while playing**: playback goes on, and the text version marks the sounding note at once. Test in Task 6.
5. **Storage turned off in the browser**: the switch reads as off and changing it doesn't throw. Test in Task 4.

---

### Task 0: Branch and Figma

**Files:**

- Commit: `docs/superpowers/specs/2026-12-20-music-as-text-design.md`, this plan

- [ ] **Step 1: Wait for `reading-in-parts` to be in `main`**

Run: `git fetch origin && git branch -r --contains reading-in-parts`
Expected: `origin/main` is listed. If not, stop and wait; the person asked for the branch to start from `main` after that merge.

- [ ] **Step 2: Branch from main and commit the design and plan**

```bash
git switch main && git pull --ff-only
git switch -c music-as-text
git add docs/superpowers/specs/2026-12-20-music-as-text-design.md docs/superpowers/plans/2026-12-20-music-as-text.md
git commit -m "Plan reading the music without seeing it"
```

- [ ] **Step 3: Check that the Figma MCP tools are available**

Call `whoami` on the Figma MCP server. If it fails, stop and ask the person to reconnect it (`AGENTS.md`).

- [ ] **Step 4: Draw in the fortissimo Figma file** (`akprPhozdIgSmzZnQ7P0GP`), after loading `figma-use`

- `Show switches` (main component, "Components" page): a "Music as text" switch after "Follow the notes", with its hint below, on both surfaces.
- A new `Music as text` component with a card in its category, naming `MusicText` and its path. Variants or parts: movement heading, start of the piece, key or time change, bar heading, start and end signs, a note, a rest, the note that sounds, two violins in one bar. Colours, spacing and radii linked to variables; Dark and Light.
- Practice with Music as text on, for computer, tablet and phone, and on the full screen. Put them in the Practice group on the "Screens" page with the next codes, labelled arrows and prototype links from the switch, and update the overview map.

Expected: screenshots of each new frame, checked for 7:1 contrast in both modes.

---

### Task 1: Facts of a note and signs of a bar (core)

**Files:**

- Create: `src/core/score/noteFacts.ts`, `src/core/score/noteFacts.test.ts`
- Create: `src/core/score/barSigns.ts`, `src/core/score/barSigns.test.ts`

**Interfaces:**

- Produces:

  ```ts
  // noteFacts.ts
  export interface NoteFacts {
    item: ScoreItem;
    /** `actual` of the tuplet the item is in. */
    tuplet?: number;
    /** Missing for rests, and for notes with no fingering (too low for a violin). */
    place?: Place;
    graces: Grace[];
    marks: Mark[];
    loudness?: Loudness;
    /** Spans beginning on this note, and spans whose last note this is. */
    begins: Span[];
    ends: Span[];
    tied: boolean;
  }
  export function noteFacts(score: Score, item: ScoreItem, places: Map<number, Place>): NoteFacts;

  // barSigns.ts
  export function barSigns(score: Pick<Score, 'signs'>, measure: number): { start: MeasureSign[]; end: MeasureSign[] };
  ```

- [ ] **Step 1: Write the failing tests**

`noteFacts.test.ts`, building scores with the helpers in `src/test`:

- `collects the place, marks, loudness, graces and tie of a note`: a note with `marks: ['down-bow']`, `loudness: 'f'`, `graces: [{ midi: 71 }]`, `tied: true` gives those, and `place` equal to `fingerings(score).get(start)`.
- `names the spans that begin and end on a note`: a slur from note A to note C gives `begins: ['slur']` on A, `ends: ['slur']` on C, and neither on B.
- `has no place for a note too low for a violin`: `midi: 50` gives `place: undefined`.
- `gives the tuplet a note is in`: a triplet gives `tuplet: 3`.
- `has only length and marks for a rest`: `{ start, length: 960, marks: ['hold'] }` gives `place: undefined`, `graces: []`, `tied: false`.

`barSigns.test.ts`:

- `puts the signs that open a bar first, and the rest at the end`: `signs: { 2: ['repeat-end', 'ending-1', 'dc'] }` gives `{ start: ['ending-1'], end: ['repeat-end', 'dc'] }` for measure 2, and empty lists for measure 3.

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run src/core/score/noteFacts.test.ts src/core/score/barSigns.test.ts`
Expected: FAIL, modules not found.

- [ ] **Step 3: Implement both**

`noteFacts` uses `isNote`, `tupletAt` from `edit.ts`, and scans `score.notes` for spans whose end equals `item.start`. `barSigns` treats `repeat-start`, `ending-1`, `ending-2`, `segno` and `coda` as start signs, and every other sign as an end sign, keeping their order.

- [ ] **Step 4: Run them to see them pass**

Run: `npx vitest run src/core/score/noteFacts.test.ts src/core/score/barSigns.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/core/score/noteFacts.* src/core/score/barSigns.*
git commit -m "Collect what a note and a bar say, for reading them in words"
```

---

### Task 2: Notes in words

**Files:**

- Move: `src/app/components/editor/useItemText.ts` → `src/app/hooks/useItemText.ts` (now shared by Practice and the editor), updating every import
- Create: `src/app/hooks/useItemText.test.tsx`
- Modify: `src/i18n/en.json`

**Interfaces:**

- Consumes: `noteFacts`, `NoteFacts` (Task 1); `fingerings` from `src/core/score/strings.ts`.
- Produces, added to what `useItemText()` returns:

  ```ts
  /** Pitch, length, tuplet, finger and string, graces, marks, loudness, spans and tie. With `at: 'place'`, then
   * "Bar 3, beat 2"; with `at: 'beat'`, then "beat 2", for under a bar heading. */
  describeFully: (facts: NoteFacts, at: 'place' | 'beat') => string;
  /** "D major, 4 crotchets in a bar, 100 beats a minute"; leaves out what is undefined. */
  describeStart: (parts: { key?: Key; meter?: Meter; bpm?: number }) => string;
  sign: (sign: MeasureSign) => string;
  ```

- [ ] **Step 1: Write the failing tests**

In `useItemText.test.tsx`, with `renderHook` inside the app providers (`src/test/renderInApp`):

- `names a whole note in order`: a note A4, crotchet, open A string, `down-bow`, slur begins, `f`, tied gives exactly `A4, crotchet, open string on the A string, down bow, slur begins, loud, tied to the next, Bar 1, beat 1`.
- `leaves out the finger where there is no place`: `midi: 50` gives a description with no "string".
- `says the tuplet and the grace notes`: a triplet quaver after grace note B gives `…, quaver, in a triplet, after a grace note, B, …`.
- `names a rest with only the beat under a bar heading`: `describeFully(restFacts, 'beat')` gives `crotchet rest, beat 4`.
- `describes the start of a piece`: D major, 4/4, 100 gives `D major, 4 crotchets in a bar, 100 beats a minute`; 6/8 gives `6 quavers in a bar`.

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run src/app/hooks/useItemText.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement**

Join the parts with ", ". Marks and loudness reuse `symbol.*` and spans reuse `symbol.slur`, `symbol.crescendo` and `symbol.diminuendo`, lower-cased with `toLocaleLowerCase` in the current locale. Signs reuse `sign.*`. The key name is the one the key menu in Compose shows. New keys, words checked with the teacher-voice skill:

```json
"announce.finger": "{finger, select, 0 {open string} 1 {first finger} 2 {second finger} 3 {third finger} other {fourth finger}} on the {string} string",
"announce.inTuplet": "in a {name}",
"announce.graces": "after {count, plural, one {a grace note} other {grace notes}}, {notes}",
"announce.begins": "{span} begins",
"announce.ends": "{span} ends",
"announce.tied": "tied to the next",
"announce.beat": "beat {beat, number}",
"announce.meter": "{beats, number} {beatType, select, 1 {semibreves} 2 {minims} 4 {crotchets} 8 {quavers} 16 {semiquavers} other {beats}} in a bar",
"announce.bpm": "{bpm, number} beats a minute"
```

A rest of a usual length is `restLength.*` lower-cased (add the missing `restLength.*` keys if only `other` exists).

- [ ] **Step 4: Run the tests, then the editor tests that use `useItemText`**

Run: `npx vitest run src/app/hooks src/app/components/editor`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A src/app src/i18n/en.json
git commit -m "Name every part of a note in words"
```

---

### Task 3: Full note names on the drawn score

**Files:**

- Modify: `src/app/pages/practice/components/score/ScoreReader/ScoreReader.tsx`, its test
- Modify: `src/i18n/en.json` (`practice.scoreLabel`, new `practice.stopped`)
- Modify: `src/app/pages/practice/PracticePage.tsx` if `place` is no longer needed by `ScoreReader`

**Interfaces:**

- Consumes: `describeFully` (Task 2), `noteFacts` (Task 1), `useNoteSound` from `src/app/hooks/useNoteSound.ts`.
- Produces: `ScoreReader` keeps its props; `place` is now only used for "Stopped at {place}".

- [ ] **Step 1: Write the failing tests** in `ScoreReader.test.tsx`

- `reads out the whole note once playback is at the chosen note`: render with `position` at a note and choose it with ArrowLeft, rerender with `position` at that note; the live region has `describeFully(…, 'place')` of that note, including "on the".
- `plays the chosen note`: with the fake audio from `src/test/fakeAudio.ts`, ArrowRight plays the note's `midi` once.
- `says where playback stopped`: rerender from `playing` to `playing={false}` with `place="Bar 12 of 20 · Beat 3"`; the live region has `Stopped at Bar 12 of 20 · Beat 3`.
- `says nothing while playing`: rerender through three positions with `playing`; the live region stays empty.
- Update the existing name check to `Full violin score for Winter Song. Turn on Music as text, under Show, to read every note.`

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run src/app/pages/practice/components/score/ScoreReader`
Expected: FAIL.

- [ ] **Step 3: Implement**

The live region shows the full description when `isAtChosen`, otherwise "Stopped at" for the render in which `playing` became false, otherwise nothing. Fingerings come from `fingerings(score)` in a `useMemo`. The note plays from `choose`, so pressing a note on the score plays it too.

- [ ] **Step 4: Run them to see them pass**

Run: `npx vitest run src/app/pages/practice`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/pages/practice src/i18n/en.json
git commit -m "Read out the whole note chosen in Practice, and where playback stopped"
```

---

### Task 4: The "Music as text" switch

**Files:**

- Create: `src/shared/hooks/useStoredSwitch.ts`, its test
- Modify: `src/app/hooks/useShortcuts.ts` (use `useStoredSwitch`)
- Create: `src/app/hooks/useMusicText.ts`
- Modify: `src/app/components/playback/ShowSwitches/ShowSwitches.tsx`, its test and story
- Modify: `src/app/pages/practice/components/panels/PlayingHelp/PlayingHelp.tsx`, `src/app/pages/practice/components/panels/MorePanel/MorePanel.tsx`
- Modify: `src/i18n/en.json` (`musicText.title`: "Music as text", `musicText.hint`)

**Interfaces:**

- Produces:

  ```ts
  // useStoredSwitch.ts: on or off in localStorage, the same in every tab and every song.
  export function useStoredSwitch(key: string, fallback: boolean): [boolean, (on: boolean) => void];
  // useMusicText.ts
  export const useMusicText = () => useStoredSwitch('music-text', false);
  // ShowSwitches: new prop
  /** Offers the Music as text switch. Practice only. */
  musicText?: boolean;
  ```

- [ ] **Step 1: Write the failing tests**

- `useStoredSwitch.test.ts`: `keeps the value for every song`, where changing it in one hook updates a second hook with the same key and `localStorage`; and `reads as the fallback and doesn't throw when storage is refused`, with `localStorage.getItem` and `setItem` throwing.
- `ShowSwitches.test.tsx`: `offers Music as text only where asked`. The switch named "Music as text" exists with `musicText` and not without, and pressing it sets `localStorage['music-text']` to `on`.
- The existing `useShortcuts` tests keep passing.

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run src/shared/hooks src/app/components/playback/ShowSwitches src/app/hooks/useShortcuts.test.tsx`
Expected: the new tests FAIL.

- [ ] **Step 3: Implement**

`useStoredSwitch` is `useShortcutSetting` made general, with an event name derived from the key, and `useShortcutSetting` becomes `useStoredSwitch('shortcuts', true)`. The stored values stay `on` and `off`, so existing choices keep working. `ShowSwitches` puts the switch last, with `musicText.hint` below it. `PlayingHelp` and `MorePanel` pass `musicText`. Update the `ShowSwitches` story with the switch.

- [ ] **Step 4: Run them to see them pass**

Run: `npx vitest run src/shared src/app/components/playback src/app/hooks src/app/pages/practice src/stories`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A src
git commit -m "Add the Music as text switch, kept for every song"
```

---

### Task 5: The MusicText component

**Files:**

- Create: `src/app/pages/practice/components/score/MusicText/MusicText.tsx`, `MusicText.module.css`, `MusicText.test.tsx`, `MusicText.stories.tsx` (title `Practice/Score/MusicText`, using `InSong`)
- Modify: `src/i18n/en.json` if the bar or violin labels need keys beyond `panel.measure` and `violins.name`

**Interfaces:**

- Consumes: `noteFacts`, `barSigns` (Task 1); `describeFully`, `describeStart`, `sign` (Task 2); `MovementHeading`; `useShownViolins`, `useViolins`; `itemsOf`, `measureAt`, `meterAt`, `keyAt`, `withViolin`.
- Produces:

  ```ts
  interface MusicTextProps {
    /** The written place playback is at, in ticks. */
    position: number;
    playing: boolean;
    /** Keep the sounding note in view while playing. */
    follow: boolean;
    /** Moves playback to a note of the open violin. */
    onChoose: (start: number) => void;
  }
  export function MusicText(props: MusicTextProps): JSX.Element;
  ```

  Each note button has `data-note-start={start}` and `data-violin={violin}`.

- [ ] **Step 1: Write the failing tests** in `MusicText.test.tsx`, with `renderInApp` and `sampleOpen`

- `starts with the key, time signature and speed`: the first paragraph matches `describeStart` of the sample score.
- `has a heading for each movement and each bar`: with movements, a level 2 heading for each titled movement, and level 3 headings `Bar 1` to `Bar N`.
- `lists the notes and rests of each bar as buttons`: the list under `Bar 1` has one button per item of `itemsOf` in that bar, named with `describeFully(…, 'beat')`. An empty bar lists its rest.
- `shows the signs at the start and end of a bar`: a bar with `repeat-start` and `dc` shows "Start repeat" before its list and the `sign.dc` words after it.
- `moves playback to a chosen note and plays it`: pressing a button calls `onChoose(start)` and plays its `midi`.
- `marks the note that sounds`: with `position` inside a note, only that button has `aria-current="true"`.
- `lists both violins in each bar when both are shown`: with a second violin and "Both", each bar has lists labelled `Violin 1` and `Violin 2`. Pressing a note of the closed violin opens it (`settings.violin` changes) and calls `onChoose`. With only violin 2 shown, there is one list with no label.
- `renders a long piece in one pass`: a 400-bar score renders 400 bar headings in under 2 seconds in the test environment.

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run src/app/pages/practice/components/score/MusicText`
Expected: FAIL.

- [ ] **Step 3: Implement**

Group `itemsOf` into bars in one pass inside a `useMemo`, with `fingerings` worked out once per violin (`fingerings(withViolin(score, other))` for the second). Before a bar where the key (`keyAt`) or meter (`meterAt`) changes, show `describeStart` of what changed. Each bar is a `section` with `content-visibility: auto` and a `contain-intrinsic-size`. While `playing && follow`, the sounding button is scrolled into view with `block: 'nearest'`, without moving focus. Styles follow the Figma `Music as text` component, with tokens only, and buttons at least 44 px with `pointer: coarse`.

- [ ] **Step 4: Run them, and the stories test, to see them pass**

Run: `npx vitest run src/app/pages/practice src/stories && npx vitest run src/test/styles.test.ts src/test/structure.test.ts`
Expected: PASS.

- [ ] **Step 5: Compare the story with the Figma component** in Dark and Light, and fix what differs.

- [ ] **Step 6: Commit**

```bash
git add src/app/pages/practice/components/score/MusicText src/i18n/en.json
git commit -m "List the music bar by bar in words"
```

---

### Task 6: Music as text in Practice

**Files:**

- Modify: `ScoreReader.tsx` and its test

**Interfaces:**

- Consumes: `useMusicText` (Task 4), `MusicText` (Task 5).

- [ ] **Step 1: Write the failing tests** in `ScoreReader.test.tsx`

- `shows the music as text in place of the drawn score when the switch is on`: with `localStorage['music-text'] = 'on'`, there is no `img` named "Full violin score…" and there is a level 3 heading `Bar 1`. The same with `full`.
- `moves focus with the arrow keys in the text`: ArrowRight in the scrolling area calls `onChoose` with the next note, and after rerendering at that position the matching `data-note-start` button has focus.
- `keeps playing when the switch is turned on`: rerender with `playing` and the switch turned on; the sounding note has `aria-current` and `onChoose` was not called.

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run src/app/pages/practice/components/score/ScoreReader`
Expected: FAIL.

- [ ] **Step 3: Implement**

With the switch on, `ScoreReader` renders `MusicText` instead of `ScoreView` inside the same `ScoreSheet`. The live region keeps "Stopped at", but leaves out the full description when the focused button already says it.

- [ ] **Step 4: Run Practice's tests to see them pass**

Run: `npx vitest run src/app/pages/practice`
Expected: PASS.

- [ ] **Step 5: Run the app and compare with the Figma screens** (computer, tablet, phone, full screen; Dark and Light), and fix what differs.

- [ ] **Step 6: Commit**

```bash
git add src/app/pages/practice
git commit -m "Show the music as text in Practice when the switch is on"
```

---

### Task 7: End to end, accessibility and docs

**Files:**

- Create: `e2e/musicText.spec.ts` (importing `test` from `e2e/test.ts`)
- Modify: `e2e/quality.spec.ts` (new screen `music as text`)
- Create: `docs/functionality/reading-without-seeing.md`; modify `docs/functionality/README.md` to list it

- [ ] **Step 1: Write the end-to-end tests**

- `reads the music as text`: `reachSheet(page)`, turn on "Music as text" (in Playing help, or More on phones), see heading level 3 `Bar 1`, press the first button in `Bar 2`, and the Position slider's value text contains `Bar 2`.
- `reads out the whole note on the drawn score`: `reachSheet(page)`, focus the scrolling area, press ArrowRight, and the live region text matches `/, (open string|first finger|second finger|third finger|fourth finger) on the [GDAE] string, Bar 1/`.
- `keeps the switch on in another song`: `reachTwoSongs(page)`, turn it on in one, open the other, and the text version is shown.
- `quality.spec.ts`: a `music as text` screen that reaches the sheet and turns on the switch, checked by axe in Dark and Light like the others.

- [ ] **Step 2: Run them**

Run: `npx playwright test e2e/musicText.spec.ts e2e/quality.spec.ts`
Expected: PASS on desktop, tablet and phone.

- [ ] **Step 3: Write the functionality page**: what a screen reader announces in Practice, the switch and where it is, and what the text version lists. Plain words, to "you".

- [ ] **Step 4: Run every check, one at a time, and read each exit code**

Run: `npm run format`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run e2e`
Expected: each exits 0.

- [ ] **Step 5: Commit**

```bash
git add e2e docs/functionality
git commit -m "Test reading the music without seeing it, and describe it"
```

- [ ] **Step 6: Report** what changed in Figma, and anything that still differs between Figma and the code.

---

### Task 8: Testing with a screen reader

Asked for by the person during the work (2026-12-20): test with a screen reader, even one made for testing, and make it part of the end-to-end tests.

**Files:**

- Modify: `package.json` (a pinned, exact version of a screen reader for tests, such as `@guidepup/virtual-screen-reader`, after checking its licence and that it needs no other site)
- Create: `e2e/screenReader.ts` (helpers) and `e2e/screenReader.spec.ts`

- [ ] **Step 1: Choose the tool.** Check whether `@guidepup/virtual-screen-reader` runs inside Playwright pages, and whether VoiceOver can be driven on this Mac (`@guidepup/guidepup`). Use the virtual one in the e2e flow, because it runs in CI on every browser. Try VoiceOver by hand once if it can run here.
- [ ] **Step 2: Write the tests**, reading what the screen reader says:
  - Practice: moving to the score and pressing Right announces the whole note.
  - The Music as text switch is found by its name and announced as a switch, off then on.
  - With the text on, moving by heading reaches `Bar 1`, then `Bar 2`; the next item is the first note, announced with its finger and string; pressing it announces nothing more than the note, and playback moves there.
  - Stopping playback announces "Stopped at…".
- [ ] **Step 3: Run them** on desktop, tablet and phone: `npx playwright test e2e/screenReader.spec.ts`. Expected: PASS.
- [ ] **Step 4: Fix anything they show**, such as sharps read badly ("F♯4"), with a test first.
- [ ] **Step 5: Run every check, then commit.**
