# Reading long songs in parts, and stopping long PDFs early

Issue #50. Approved direction (2026-12-20): build the song parts and the early length check for PDFs; leave PDF groups of 4 pages for later.

## Why

Phones close the tab when reading takes too much memory. Measured in Chrome pretending to be a phone (`.tmp/tools/memory.mjs`):

|                      | Page process                   | Graphics process          |
| -------------------- | ------------------------------ | ------------------------- |
| PDF, 13 and 16 pages | 1.3–1.7 GB, level after page 3 | – (read on the processor) |
| Song, 2 minutes      | 1.55 GB                        | 3.16 GB                   |
| Song, 8½ minutes     | 2.40 GB                        | 3.70 GB                   |

Songs grow with their length, by about 130 MB a minute in the page and 80 MB in the graphics process: demucs-web keeps all four stems at full length. PDFs don't grow page by page. A 16-page Bach sonata was read for 15 minutes and only then refused as longer than 10 minutes.

## Goals

- A song longer than 2½ minutes is separated in parts of 2 minutes, each in a new worker that ends before the next starts.
- A PDF stops being read as soon as the music read so far is longer than 10 minutes, with the "too long" message the person sees today.

## Non-goals

- Groups of 4 PDF pages in new workers (the numbers don't show enough gain).
- A smaller separation model, or a different provider for phones.
- Any new screen or text: the progress bar and messages stay as they are, so Figma doesn't change.

## Approaches

1. **Parts in new workers, joined in the page (chosen).** `browserEngine` cuts the song into parts with 5 seconds of overlap, runs separation in one worker per part, joins the vocals with a crossfade over the overlap, then runs notes and beats on the whole song in a last worker. Frees everything between parts, as the issue asks.
2. Parts in the same worker. Simpler, and saves the demucs-web outputs, but the WebGPU and WebAssembly memory never shrinks within a worker.
3. Patching demucs-web to keep only the vocals. Saves the most per minute, but forks a dependency we pin as published.

For PDFs, homr-web reports the length read so far with each page, and fortissimo stops reading when it's too long. The alternative, guessing from the page count, would refuse short pieces printed on many pages.

## Design

**Songs (fortissimo, `src/core/engine`)**

- `parts.ts`: `partsOf(length, sampleRate)` gives `{ start, end }` ranges of 120 s plus 5 s overlap on each side; one range when the song is under 150 s. `joinParts` crossfades linearly over each overlap.
- The worker takes two requests: `separate` (one part, returns its vocals in stereo) and `finish` (the whole audio and the joined vocals; returns melody, grid and backing as today). The model download (`tools`) happens in the first `separate`.
- Progress for `separate` is `(part + fraction) / parts`. The other steps report as today.
- Each worker is ended with `terminate()` whether it finishes, fails or is cancelled. Cancelling stops the current worker and starts no more.

**PDFs (homr-web, then a new pin in fortissimo)**

- The `pages` progress gains `quarters`: the length of the music read so far, in quarter notes, from the time signatures and measures already carried between pages.
- fortissimo's `browserSheetReader` aborts the reading and throws `too-long` once `quarters × 60 / 96 > 600` (96 is `DEFAULT_BPM`; a tempo mark printed in the PDF isn't known until the end, and the full check after reading stays as it is).

## Tests

- Unit: `partsOf` edges (under 150 s, exactly 150 s, a remainder shorter than the overlap), `joinParts` keeps the length and crossfades; `browserEngine` starts one worker per part and ends each, and cancelling between parts starts no more; the reader stops early on `quarters`.
- homr-web: `quarters` grows page by page, including a change of time signature.
- e2e: a long song still becomes a score (the e2e engine), and a long PDF ends with "That music is too long" before the last page.

## Outcome (2026-12-20)

The song parts were built, measured and taken out again. The first measurements ran WebGPU on SwiftShader, the software fallback of headless Chromium, which made the graphics process look large and long songs very slow. Measured again on the Mac graphics card (`--use-angle=metal`), with production builds:

| Song       | Version | Page process, separating | Page process, at the end |
| ---------- | ------- | ------------------------ | ------------------------ |
| 2 minutes  | main    | 1.9 GB                   | 1.5 GB                   |
| 2 minutes  | parts   | 1.7 GB                   | 1.5 GB                   |
| 8½ minutes | main    | 2.5 GB                   | 2.8 GB                   |
| 8½ minutes | parts   | 3.2 GB                   | 3.4 GB                   |

The parts raised the peak of long songs, most likely because a worker ended with `terminate()` doesn't give its memory back before the next one starts. The growth with length is largest at the end, where the notes and the beat are found on the whole song, which the parts don't change. Only the early stop for long PDFs was kept. The next step, if phones still fail on songs, is measuring on a real phone.
