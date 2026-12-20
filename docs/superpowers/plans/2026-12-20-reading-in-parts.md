# Reading in Parts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Separate long songs in 2-minute parts, each in a worker of its own, and stop reading a PDF as soon as the music is longer than 10 minutes.

**Architecture:** `browserEngine` cuts the song with `partsOf`, runs one `separate` worker per part, joins the vocals with `joinParts`, then runs one `finish` worker for notes and beats on the whole song. homr-web reports `quarters` read so far with each page; `makeSheetReader` aborts the read and throws `too-long` when they pass 10 minutes at 96 a minute.

**Tech Stack:** TypeScript, Vitest, Web Workers, onnxruntime-web, demucs-web, homr-web (`~/Code/homr-web`, pinned by commit).

**Spec:** `docs/superpowers/specs/2026-12-20-reading-in-parts-design.md`

## Global Constraints

- Part 120 s, overlap 5 s on each side, one part for songs under 150 s.
- The length limit stays `MAX_SECONDS` (600, `src/core/audio/decode.ts`); PDFs are judged at `DEFAULT_BPM` 96.
- Every worker ends with `terminate()`, on success, failure and cancel. Cancelling starts no further worker.
- No new text, screen or step: `STEPS` stays `['tools', 'separate', 'notes', 'score']`, logs stay the same ids, Figma doesn't change.
- `src/core` never imports from `src/app`. Packages pinned exactly; homr-web pinned by commit in `package.json` (both the dependency and the `allowBuilds`-style entry on line 69).
- Work on the branch `reading-in-parts` in fortissimo; homr-web on `main` (the user's fork), pushed when its tests pass.

## Review Focus

1. A song barely over 150 s, or with a last remainder under 30 s: no tiny last part (merged into the one before). Test in Task 1.
2. Cancel while the third part is running: that worker ends, no `finish` worker starts, the promise rejects with the signal reason. Test in Task 3.
3. A part's worker crashes (`onerror`) or replies `failed`: the whole analysis rejects with its reason and no later worker starts. Test in Task 3.
4. Progress never goes backwards across parts, and `log.tools` and `log.separated` each appear once. Test in Task 3.
5. A PDF with no time signature at all: counted as 4/4, so the early check still works. Test in Task 4.

---

### Task 1: Cutting and joining parts

**Files:**

- Create: `src/core/engine/parts.ts`, `src/core/engine/parts.test.ts`

**Interfaces:**

- Produces: `PART_SECONDS = 120`, `OVERLAP_SECONDS = 5`; `interface Part { start: number; end: number }` (samples, the overlap included); `partsOf(length: number, sampleRate: number): Part[]`; `joinParts(parts: { part: Part; vocals: Stereo }[], length: number): Stereo`.

Rules: cores are `[k·120 s, (k+1)·120 s)`; a final core shorter than 30 s joins the one before (so under 150 s is one part); each part reaches 5 s past its core on both sides, clamped to `[0, length]`. `joinParts` writes each part in place and, where two parts overlap, fades linearly from the earlier to the later over the overlap.

- [ ] **Step 1: Write the failing tests**

```ts
const R = 100; // samples a second, to keep arrays small
test('keeps a song under two and a half minutes in one part', () => {
  expect(partsOf(149 * R, R)).toEqual([{ start: 0, end: 149 * R }]);
});
test('cuts a long song into two-minute parts that overlap by five seconds each side', () => {
  expect(partsOf(300 * R, R)).toEqual([
    { start: 0, end: 125 * R },
    { start: 115 * R, end: 245 * R },
    { start: 235 * R, end: 300 * R },
  ]);
});
test('joins a short remainder to the part before', () => {
  expect(partsOf(259 * R, R)).toEqual([
    { start: 0, end: 125 * R },
    { start: 115 * R, end: 259 * R },
  ]);
});
test('crossfades the vocals where parts overlap, keeping the length', () => {
  const [a, b] = partsOf(260 * R, R);
  const filled = (p: Part, v: number) => ({
    part: p,
    vocals: { left: new Float32Array(p.end - p.start).fill(v), right: new Float32Array(p.end - p.start).fill(v) },
  });
  const { left } = joinParts([filled(a, 1), filled(b, 3)], 260 * R);
  expect(left.length).toBe(260 * R);
  expect(left[100 * R]).toBe(1);
  expect(left[120 * R]).toBeCloseTo(2, 1);
  expect(left[200 * R]).toBe(3);
});
```

- [ ] **Step 2: Run** `npx vitest run src/core/engine/parts.test.ts` — Expected: FAIL, module not found.
- [ ] **Step 3: Implement** `partsOf` and `joinParts` in `src/core/engine/parts.ts`.
- [ ] **Step 4: Run** the same command — Expected: 4 passed.
- [ ] **Step 5: Commit** `git add src/core/engine/parts.* && git commit -m "Cut songs into overlapping two-minute parts and join their voices with a crossfade"`

### Task 2: A worker that separates one part, or finishes the song

**Files:**

- Modify: `src/core/engine/worker.ts`, `src/core/engine/worker.test.ts`

**Interfaces:**

- Produces:

  ```ts
  export type Request =
    | { type: 'separate'; part: Stereo; first: boolean; allowSlow: boolean }
    | { type: 'finish'; audio: Stereo; vocals: Stereo; pitchModelUrl: string; allowSlow: boolean };
  export type Reply =
    | { type: 'update'; update: Update }
    | { type: 'separated'; vocals: Stereo }
    | { type: 'done'; analysis: Analysis }
    | { type: 'failed'; reason: FailureReason; detail: string };
  ```
- `separate`: checks providers as today (so `unsupported` fails on the first part), prepares the separation model and, when `first`, removes old models and prepares the beat model too, reporting `tools` and `log.tools` only when `first`; reports `separate` fractions of this part without `log.separated`; replies `separated` with stereo vocals, transferring their buffers.
- `finish`: prepares the beat model (no `tools` updates), takes the voice out of the backing (`audio − vocals` per channel), finds notes on `toMono(vocals)` and beats on `audio`, reports `notes` and `score` with their logs as today, replies `done`.

- [ ] **Step 1: Rewrite the tests for the two requests.** Keep the model mocks. Replace `analyse()` with `send(request)`. Tests:
  - `'separates one part and returns its voice'`: `separate` with `first: true` → last reply `{ type: 'separated', vocals: { left: ≈0.2…, right: ≈0.2… } }`.
  - `'downloads the tools only for the first part'`: `first: false` → no update with step `tools`, and `models.load` called once (separation only).
  - `'finishes the song from its voice'`: `finish` with audio 0.5 and vocals 0.2 → `done`, melody as `sung`, grid `{ beatsPerBar: 4, bpm: 120 }`, `backing.left[100] ≈ 0.3`.
  - Logs: first `separate` gives `[{ id: 'log.tools' }]`; `finish` gives `log.notes` then `log.beat` as today.
  - Keep the failure table, sending `separate` for `unsupported`, `download`, `failed`, and `finish` for `no-melody`, `no-beat`. Keep the `unhandledrejection` test.
- [ ] **Step 2: Run** `npx vitest run src/core/engine/worker.test.ts` — Expected: FAIL (old request shape).
- [ ] **Step 3: Implement** the two requests in `worker.ts`, keeping `separate`, `findMelody` and `findBeats` as they are.
- [ ] **Step 4: Run** the same command — Expected: all pass. Then `npm run typecheck` — Expected: errors only in `browserEngine.ts` (fixed in Task 3).
- [ ] **Step 5: Commit** together with Task 3 (the engine doesn't typecheck in between).

### Task 3: The engine runs one worker per part

**Files:**

- Modify: `src/core/engine/browserEngine.ts`, `src/core/engine/browserEngine.test.ts`

**Interfaces:**

- Consumes: `partsOf`, `joinParts`, `SAMPLE_RATE`, the Task 2 `Request` and `Reply`.
- Produces: `browserEngine.analyse` with the same signature as today.

Flow: for each part in order, start a worker, post `{ type: 'separate', part: slices of left and right, first: index === 0, allowSlow }`, forward its updates (`separate` fractions mapped to `(index + f) / parts`; `tools` only from the first), wait for `separated`, terminate. After the last, report `{ step: 'separate', fraction: 1, log: { id: 'log.separated' } }`, join, start the `finish` worker with the whole audio and the joined vocals, forward its updates, resolve with `done`. A helper `runWorker(request, onUpdate, signal)` that resolves with the final reply and always terminates keeps it short.

- [ ] **Step 1: Write the failing tests** (FakeWorker keeps a list `FakeWorker.all`):
  - `'separates a short song in one worker, then finishes in another'`: 10 s of audio → worker 1 posted `{ type: 'separate', first: true, … }`, reply `separated` → it is terminated and worker 2 posted `{ type: 'finish', pitchModelUrl: stringContaining('basic-pitch/model.json'), … }`; reply `done` → resolves with the analysis, worker 2 terminated.
  - `'gives each two-minute part a worker of its own, one at a time'`: 300 s of audio (use `SAMPLE_RATE`) → three `separate` workers in turn, each started only after the one before was terminated, the second with `first: false` and a part of `130 * SAMPLE_RATE` samples.
  - `'moves the progress on across parts and tells of the separation once'`: fractions from part 1 at 0.5 and part 2 at 0.5 of three come out as 1/6 and 3/6; exactly one `log.separated`.
  - `'stops the running worker and starts no more when cancelled'`: abort during part 2 → it is terminated, `FakeWorker.all.length` stays 2, rejects.
  - Keep: failure reply rejects with its reason; `onerror` rejects with `failed`; neither starts another worker.
- [ ] **Step 2: Run** `npx vitest run src/core/engine/browserEngine.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** in `browserEngine.ts`.
- [ ] **Step 4: Run** `npx vitest run src/core/engine && npm run typecheck` — Expected: all pass, exit 0.
- [ ] **Step 5: Commit** `git add src/core/engine && git commit -m "Separate long songs two minutes at a time, each part in a worker of its own"`

### Task 4: homr-web reports how long the music read so far is

**Files (in `~/Code/homr-web`):**

- Modify: `src/homr/processImage.ts` (`PageInfo`, `runHomr`), `src/homr/layout.ts` (new `countQuarters`), `src/worker.ts` (progress message), `src/protocol.ts` (`quarters` on the progress message), `src/reader.ts` (`Progress.quarters?: number`), README (the progress fields).
- Test: `src/homr/layout.test.ts` (or the file `countMeasures` is tested in), `src/reader.test.ts`.

**Interfaces:**

- Produces: `countQuarters(page: Element, times: (TimeSignature | null)[] | null): number` — the sum over the first part's measures of `beats × 4 / beat-type`, following `<time>` changes inside the page and starting from `times` (the time signature carried in from the page before), 4/4 when none is known. `onPage` info gains `quarters` (running total); the worker posts it; `Progress` gains `quarters?: number` on `pages` steps.

- [ ] **Step 1: Failing tests:** `countQuarters` of a page with three 3/4 measures is 9; of a page with no time signature and two measures, carried `null`, is 8; of a page carrying 6/8 with two measures is 6; a page that changes from 2/4 to 3/4 after one measure counts 2 + 3. In `reader.test.ts`, a progress message with `quarters: 12` reaches `onProgress` as `{ step: 'pages', done, total, quarters: 12 }`.
- [ ] **Step 2: Run** homr-web's unit tests for those files — Expected: FAIL.
- [ ] **Step 3: Implement**, counting each page right after `readPage` in `runHomr`, with the `times` carried into it.
- [ ] **Step 4: Run** homr-web's whole check (`npm test`, its lint and typecheck, as its README or `package.json` say) — Expected: all pass.
- [ ] **Step 5: Commit and push** homr-web `main`: `"Report the length of the music read so far with each page, in quarter notes"`. Note the commit hash.

### Task 5: fortissimo stops a long PDF early

**Files:**

- Modify: `package.json` and `package-lock.json` (new homr-web commit), `src/core/sheet/browserSheetReader.ts`, `src/core/sheet/browserSheetReader.test.ts`

**Interfaces:**

- Consumes: `Progress.quarters` from Task 4, `MAX_SECONDS`, `DEFAULT_BPM` (export it from `readMusicXml.ts` if it isn't).

`makeSheetReader` makes its own `AbortController`, aborted by `signal` too, and passes its signal to `reader.read`. In `onProgress`, when `quarters * 60 / DEFAULT_BPM > MAX_SECONDS`, it aborts with `new EngineError('too-long')`; the catch turns that reason into the thrown error. The reader is closed as today.

- [ ] **Step 1: Update the pin** to the Task 4 commit in both places in `package.json`, run `npm install`, and check `npm ls @claudiamatosa/homr-web` shows it.
- [ ] **Step 2: Failing tests** (the `fake` read gains the signal and rejects when it aborts):
  - `'stops reading as soon as the music is longer than ten minutes'`: progress with `quarters: 961` (just over 600 s at 96) → rejects with `EngineError` reason `too-long`, the read's signal is aborted and `close` is called, and later pages are never read.
  - `'keeps reading music up to ten minutes long'`: `quarters: 960` → resolves.
- [ ] **Step 3: Run** `npx vitest run src/core/sheet/browserSheetReader.test.ts` — Expected: FAIL.
- [ ] **Step 4: Implement** in `browserSheetReader.ts`.
- [ ] **Step 5: Run** the same — Expected: pass.
- [ ] **Step 6: Commit** `"Stop reading a PDF as soon as the music is longer than ten minutes"`.

### Task 6: Documents, measurement and the full check

- [ ] **Step 1:** Update the "Memory" section of `AGENTS.md` (songs are separated two minutes at a time, each part in its own worker) and any page in `docs/functionality` that describes how a song is read (`grep -rl "separat" docs/functionality`). Close the issue's question in a comment-ready note: what was built, and that PDF groups of 4 were left out with the numbers.
- [ ] **Step 2:** Measure again with `.tmp/tools/memory.mjs` on `.tmp/songs-for-testing/long-two-songs.mp3` (desktop, `LIMIT_MIN=6`): Expected: page process peak near the 2-minute song (≈1.6 GB) instead of 2.4 GB. Report the numbers whatever they are.
- [ ] **Step 3:** Run `npm run format`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run e2e` (with `caffeinate -d -u -i`), checking each exit code.
- [ ] **Step 4:** Commit the documents.

Note on e2e: `e2eEngine` and `e2eSheetReader` replace the real engine and reader in the browser tests, so the new behaviour is proven by the unit tests of Tasks 1–5 and by the measurement in Task 6, not by new e2e tests (a departure from the spec's test list).
