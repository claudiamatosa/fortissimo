# Editing movements, and going to each one: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** People can start, name and join movements in Arrange and Compose, set the key of one movement in Compose, and go to any movement from a menu or with Page Up and Page Down.

**Architecture:**

- Pure score changes go in `src/core/score/edit.ts`, and part lookups in `src/core/score/movements.ts`.
- The editor gets three actions in `useScoreEditor`, and a Movement section in the Selected panel.
- One shared hook, `useMovements`, feeds:
  - a `MovementPanel` setting on the playback bar, in practice and in the editor,
  - a row in the phone More panel,
  - the Page Up and Page Down keys.

**Tech Stack:** React, TypeScript, Vitest, Playwright, CSS modules, Figma MCP.

**Spec:** `docs/superpowers/specs/2026-12-19-movement-editing-design.md`

**Figma (drawn 2026-12-19, file `akprPhozdIgSmzZnQ7P0GP`):**

- Practice:
  - desktop C23 (Movement setting in the bar, PgUp PgDn in the shortcut row) and C24 (menu open)
  - tablet C23
  - phone C24 (More, with a Movement row) and C25 (Movement, from More)
- Arrange:
  - E10 (All shortcuts: "PgUp PgDn · go to another movement" under Everywhere)
  - E11 (Movement section: hint and "Start a movement here")
  - E12 (Name box and "Join to the one before"; Movement setting in the editor bar)
- Compose: F22 (key menu with "Key of II. Andante" above Major and Minor)

## Global Constraints

- Every change to a score goes through `src/core/score/edit.ts`, and can be undone. Nothing else edits notes or movements.
- Movements stay `score.movements: { measure, title?, key? }[]`, sorted, never two at one measure. Saved files, `readDetails.ts` and `VERSION` don't change.
- A new movement takes the key at its bar, so it gets no `key`. A movement whose `key` equals the key before it loses `key`.
- All text goes in `src/i18n/en.json`, in the teacher voice. Labels match Figma exactly:
  - `Movement`, `Start a movement here`, `Name`, `Join to the one before`
  - `A movement starts on a new line, with its name above the music.`
  - `Key of {name}`, `Bar {measure}`, `go to another movement`, `movement`, `PgUp PgDn`
- Code finds elements by `data-` attributes, and tests by role, text or test ID.
- One component per folder, with its CSS module and story. Story titles follow the path. `stories.test.tsx` renders them all.
- Touch targets are 44 px with `pointer: coarse`. Text has 7:1 contrast in Dark and Light.
- Before every push, run `npm run format`, `npm run lint`, `npm run typecheck`, `npm test` and `npm run e2e`, and check their exit codes. Push only when asked.

## Review Focus

1. **Untitled parts in the menu:** a movement with no name, or the bars before the first movement. The menu, the More row and the phone list still need a label: "Movement {number}" for untitled movements and "The beginning" for an untitled part at bar 1. Covered in Task 3.
2. **Removing a bar that starts a movement when the next bar starts one too.** The later movement stays and the earlier one goes, with no two movements at one measure. Removing the last bar never leaves a movement past the end. Covered in Task 1.
3. **Joining a movement with its own key.** Notes in its bars keep their pitch: `alter` is dropped there, as `setKey` does. Covered in Task 1.
4. **Typing a name and leaving the box.** The name is committed once, as one undo step, on blur or Enter. Esc puts back the old name. A name of only spaces removes the title. Covered in Task 2.
5. **A heading chosen while the Selected panel is collapsed.** The panel opens before the name box gets focus. Covered in Task 2.

---

### Task 1: Movement edits in the core

**Files:**

- Modify: `src/core/score/edit.ts` (`addMeasure`, `removeMeasure`, new functions)
- Modify: `src/core/score/movements.ts` (part lookups)
- Test: `src/core/score/edit.test.ts`, `src/core/score/movements.test.ts`

**Interfaces:**

- Produces (edit.ts):
  - `startMovement(score: Score, measure: number): Score`
  - `nameMovement(score: Score, measure: number, title: string): Score`
  - `joinMovement(score: Score, measure: number): Score`
  - `setKeyFrom(score: Score, measure: number, key: Key): Score`
- Produces (movements.ts):
  - `partStart(score, measure): number`: the first measure of the part a measure is in
  - `nextPart(score, measure): number | undefined`
  - `previousPart(score, measure): number | undefined`: the start of the part before. In the first bar of a part, it is the part before that one.

- [ ] **Step 1: Write the failing tests.** In `edit.test.ts`, with a 16-bar score whose movements are `[{measure:0,title:'I'},{measure:8,title:'II'}]` unless said otherwise:
  - `startMovement(score, 4).movements` → measures `[0,4,8]`, and the new one has no title and no key. At a measure that already starts one, the score is returned unchanged. On a score without movements, `startMovement(s, 4).movements` → `[{measure:4}]`.
  - `nameMovement(score, 8, '  II. Andante ').movements[1].title` → `'II. Andante'`. With `'   '`, the movement has no `title` key.
  - `joinMovement(score, 8).movements` → `[{measure:0,title:'I'}]`. Joining the only movement leaves `movements` undefined. If the joined movement had `key: {fifths:-1}` and a note in bar 9 had `alter`, that note loses `alter` and keeps `midi`.
  - `setKeyFrom(score, 9, G)` sets `movements[1].key = G` and drops `alter` only from notes in bars 8 to 15. If movement 3 at bar 12 had no key, it gets the old key, so its bars don't change. With G as the key before, the movement ends up without `key`. On a score without movements, it acts as `setKey`. At measure 2, with the first movement at 0, it sets `score.key`.
  - `addMeasure(score, 3).score.movements` → measures `[0,9]`. `addMeasure(score, 8)` keeps the movement at 8.
  - `removeMeasure(score, 3)` gives `[0,7]`.
  - `removeMeasure(score, 8)` gives `[0,8]`, with title 'II', now on the old bar 10.
  - With movements at 8 and 9, `removeMeasure(score, 8)` keeps only the one from 9, now at 8.
  - Removing the last bar drops a movement that started there.
  - In `movements.test.ts`, with parts at `[0,8]` in 16 bars:
    - `partStart(s,10)` → 8
    - `nextPart(s,3)` → 8, and `nextPart(s,9)` → undefined
    - `previousPart(s,10)` → 8, `previousPart(s,8)` → 0, `previousPart(s,0)` → undefined
- [ ] **Step 2: Run `npx vitest run src/core/score/edit.test.ts src/core/score/movements.test.ts`.** Expected: FAIL, the functions are missing and movements don't shift.
- [ ] **Step 3: Implement.**
  - Movement shifting in `addMeasure`/`removeMeasure` uses the same `later`/`earlier` mapping as `signs`. After `removeMeasure`, keep the last movement at each measure, and drop any at or past the new `measures`.
  - Dropping `alter` in a range reuses the body of `setKey` through `inBoth`, limited to notes whose `start` is in `[barStart(first), barStart(last + 1))`.
  - Return `movements` undefined when the list is empty.
- [ ] **Step 4: Run the same command.** Expected: PASS. Then run `npm test`. Expected: all pass.
- [ ] **Step 5: Commit** "Start, name and join movements, set the key of one, and keep movements on their bars when bars change".

### Task 2: Editing movements in the Selected panel

**Files:**

- Modify: `src/app/components/editor/useScoreEditor.ts`
- Create: `src/app/components/editor/MovementDetails/{MovementDetails.tsx,MovementDetails.module.css,MovementDetails.stories.tsx,MovementDetails.test.tsx}`
- Modify: `src/app/components/editor/SelectedPanel/SelectedPanel.tsx`: after `SymbolChips`, before "Show", only when `item && !span`
- Modify: `src/app/components/score/ScoreView/useDrawnScore.ts`: `DrawnHeading` gains `measure: number`, read from `id="movement-N"`
- Modify: `src/app/components/score/MovementHeading/MovementHeading.tsx` and `MovementHeadings.tsx`. They get an optional `onChoose(measure)`. With it, the title is a `<button type="button">` inside the `h2`, so the heading stays a heading. The `h2` gets `data-movement={measure}`.
- Modify: `src/app/components/editor/EditableScore/EditableScore.tsx`: passes `onChoose={editor.nameMovement}`
- Modify: `src/i18n/en.json`

**Interfaces:**

- Consumes: `startMovement`, `nameMovement`, `joinMovement` from Task 1
- Produces on `ScoreEditor`:
  - `startMovement(): void` and `joinMovement(): void`, both acting on the measure of the selected item
  - `renameMovement(title: string): void`
  - `nameMovement(measure: number): void`: selects the first item of that measure, opens the Selected panel, and adds 1 to `naming`
  - `naming: number`
  - `movementHere: Movement | undefined`: the movement starting at the measure of the selected item
- i18n:
  - `movement.title` "Movement"
  - `movement.start` "Start a movement here"
  - `movement.hint` "A movement starts on a new line, with its name above the music."
  - `movement.name` "Name"
  - `movement.join` "Join to the one before"
  - `message.movementStarted` "Bar {measure} now starts a movement."
  - `message.movementJoined` "The movement is now part of the one before."

- [ ] **Step 1: Write the failing tests** in `MovementDetails.test.tsx`, using `WithEditor` from `src/test`:
  - A selected note in bar 5 of a score without movements shows the hint and "Start a movement here". Pressing it gives `score.movements` `[{measure:4}]`, and the "Name" box appears.
  - Typing "Trio" in "Name" and pressing Enter sets the title once. One undo removes the title, not letter by letter.
  - Blur commits too. Esc puts back the old text and changes nothing.
  - "Join to the one before" removes the movement.
  - When `naming` changes, the Name box gets focus.
- [ ] **Step 2: Run `npx vitest run src/app/components/editor/MovementDetails`.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - The actions in `useScoreEditor` use `apply`, with the messages above.
  - `MovementDetails` keeps the typed name in local state and commits on blur or Enter.
  - It uses `TextField` and `Button appearance="outlined-on-dark"`, with an `h3` "Movement" like the other panel sections.
  - It also shows for a written song.
- [ ] **Step 4: Run the test again.** Expected: PASS. Then run `npm test`. Expected: all pass, including `stories.test.tsx` and `styles.test.ts`.
- [ ] **Step 5: Write the e2e test** in `e2e/movements.spec.ts`, skipped on phones:
  - Open `movements.musicxml` in Arrange.
  - Click the heading "II. Andante". The Name box has focus with that value. Rename it to "II. Adagio", press Enter, and expect a level-2 heading "II. Adagio".
  - Select a note in bar 2. Press "Start a movement here", and type "Intermezzo". Expect a heading "Intermezzo".
  - Press "Join to the one before". The heading goes.
- [ ] **Step 6: Run `npx playwright test e2e/movements.spec.ts --project=desktop`.** Expected: PASS.
- [ ] **Step 7: Commit** "Start, name and join movements from the Selected panel, and choose a heading to rename it".

### Task 3: Going to a movement: the menu, the More row and the keys

**Files:**

- Create: `src/app/hooks/useMovements.ts` (+ test)
- Create: `src/app/components/playback/MovementPanel/{MovementPanel.tsx,.module.css,.stories.tsx,.test.tsx}`
- Modify:
  - `src/app/pages/practice/PracticePage.tsx`: the panel goes first in the bar, and on small screens it is left out of the bar and a More row is used instead
  - `src/app/components/editor/EditorWorkspace/EditorWorkspace.tsx`: the panel goes first in the bar
  - `src/app/pages/practice/components/panels/MorePanel/MorePanel.tsx`: a `'movement'` view, opened by the first `MoreRow`
  - `src/i18n/en.json`

**Interfaces:**

- Consumes: `movementRanges`, `nextPart`, `previousPart` and `partStart` from Task 1
- Produces: `useMovements(written: number)` returns `{ parts: { measure: number; label: string }[]; current: number /* index */; go(measure: number): void; next(): void; previous(): void } | undefined`. It is undefined when the score has no movements.
  - `go` seeks to `barStart(measure)` through the caller's `goTo`. So the signature is `useMovements(written, goTo, onGo?)`, and `onGo` lets the editor select the first item.
  - `go` then scrolls `[data-movement="<measure>"]` into view with `{ block: 'start' }`, or the top of the sheet for an untitled part.
- i18n:
  - `movements.title` "Movement"
  - `movements.untitled` "Movement {number}"
  - `movements.beginning` "The beginning"
  - `movements.bar` "Bar {measure}"
  - `shortcuts.movement` "movement"
  - `shortcuts.movements` "go to another movement"
  - `shortcuts.pageKeys` "PgUp PgDn"

- [ ] **Step 1: Write the failing tests.**
  - `useMovements`:
    - With parts at 0 ('I') and 8 ('II') and written in bar 10, `current` is 1 and the labels are `['I','II']`.
    - An untitled second movement is labelled "Movement 2".
    - A first movement at bar 4 gives the parts "The beginning" (bar 1) and the title.
    - `previous()` in bar 10 goes to bar 8 (measure 8). In bar 9, it goes to measure 0.
    - `next()` in the last part does nothing.
  - `MovementPanel` shows the setting "Movement" with the current label, and a menu of the labels with "Bar 1" and "Bar 9" as details. Choosing one calls `go`.
- [ ] **Step 2: Run `npx vitest run src/app/hooks/useMovements.test.ts src/app/components/playback/MovementPanel`.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - `MovementPanel` is `Setting` + `Choice layout="menu"`, like `RepeatPanel`.
  - Practice and the editor add `pagedown: next, pageup: previous` to `useShortcuts`, and "PgUp PgDn · movement" to the shortcut row. Both happen only with movements.
  - The All shortcuts dialog lists "PgUp PgDn · go to another movement" under Everywhere, as in E10.
  - In the editor, `onGo` selects the first item of the measure.
- [ ] **Step 4: Run the tests again.** Expected: PASS. Then run `npm test`. Expected: all pass.
- [ ] **Step 5: Write the e2e tests** in `e2e/movements.spec.ts`:
  - In practice, open `movements.musicxml` and choose "Movement" then "II. Andante". The place reads "Bar 9" (from `movements.musicxml`), and the heading is in view.
  - Press PageUp, and the place goes back to bar 1.
  - On phones, the same through More then Movement.
  - In Arrange, PageDown selects the first note of II.
  - A piece without movements shows no "Movement" setting.
- [ ] **Step 6: Run `npx playwright test e2e/movements.spec.ts`.** Expected: PASS on desktop, phone and tablet.
- [ ] **Step 7: Commit** "Go to each movement from the playback bar, More on phones, and Page Up and Page Down".

### Task 4: The key of one movement in Compose

**Files:**

- Modify: `src/app/pages/compose/components/page/KeyMenu/KeyMenu.tsx`
- Modify: `src/app/components/editor/EditorWorkspace/EditorWorkspace.tsx`: `start` may be a function `(editor: ScoreEditor) => ReactNode`
- Modify: `src/app/pages/compose/ComposePage.tsx`
- Test: `src/app/pages/compose/ComposePage.test.tsx`

**Interfaces:**

- Consumes: `setKeyFrom` (Task 1), `keyAt` and `movementAt` from `movements.ts`, and `editor.item`
- `KeyMenu({ measure }: { measure?: number })`:
  - It shows and changes `keyAt(score, measure)` through `setKeyFrom(score, measure, key)` when the score has movements and a measure is given.
  - Otherwise it uses `setKey` as now.
  - With movements, a line "Key of {name}" sits above Major and Minor. The name is the part label from `useMovements` (Task 3).
- i18n: `key.of` "Key of {name}"

- [ ] **Step 1: Write the failing tests** in `ComposePage.test.tsx`:
  - With movements at 0 and 8 and a note selected in bar 10, the key menu shows "Key of II. Andante". Choosing G major sets `movements[1].key` and leaves `score.key`.
  - With no note selected, choosing a key changes `score.key`.
- [ ] **Step 2: Run `npx vitest run src/app/pages/compose/ComposePage.test.tsx`.** Expected: FAIL.
- [ ] **Step 3: Implement** as in the Interfaces block.
- [ ] **Step 4: Run the test again.** Expected: PASS. Then run `npm test`. Expected: all pass.
- [ ] **Step 5: Commit** "Change the key of the movement with the selected note in Compose".

### Task 5: Figma cards, docs and the full run

**Files:**

- Figma "Components · App":
  - a card for `MovementDetails` (App/Editor) and one for `MovementPanel` (App/Playback), each with what it is for and its name in code
  - `MovementHeading`: note that in the editor it is a button
- Modify: `docs/functionality/movements.md`, with editing, the menu, the keys and the key per movement
- Modify: `e2e/quality.spec.ts`: add the Arrange screen with a movement selected, and practice with the Movement menu open

- [ ] **Step 1:** Draw the two cards in Figma, and take screenshots of the built screens next to E11, E12, C24, phone C25 and F22. Fix the code wherever it differs.
- [ ] **Step 2:** Update the doc and the quality list.
- [ ] **Step 3:** Run `npm run format`, `npm run lint`, `npm run typecheck`, `npm test` and `npm run e2e`, with Safari's display kept on through `caffeinate -d -u -i`. Expected: every exit code is 0.
- [ ] **Step 4: Commit** "Describe editing and going to movements, and check the new screens for accessibility".
