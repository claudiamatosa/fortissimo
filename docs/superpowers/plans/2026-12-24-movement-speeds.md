# A speed for each movement: implementation plan

> **For agentic workers:** use superpowers:executing-plans, task by task.

**Goal:** each movement has its own speed, from the file or the title, which the Speed button shows and changes.

**Architecture:** `Movement.bpm` holds the speed as written, and `settings.speeds` how much slower or faster each movement is practised. `Pace` in `src/core/audio/pace.ts` is a list of speeds along the song that the player follows.

**Spec:** [2026-12-24-movement-speeds-design.md](../specs/2026-12-24-movement-speeds-design.md)

## Constraints

- Figma first. All text in `en.json`. Score changes only through `edit.ts`. New saved fields are optional, checked in `readDetails.ts`.
- `src/core` never imports from `src/app`. Speeds are 20 to 400, and practice 0.5 to 1.5 times that.

## Review focus

- A movement that starts between two beats, as after an odd number of 3/8 bars, plays in time.
- A loop or a repeat sign across two movements uses the right speed each time round.
- A PDF of nearly 10 minutes at 96 with an Adagio still opens, at the speed of an Adagio, and can be saved and opened again.
- An old song with `speed: 0.8` and movements still plays at 0.8.
- A slider in one movement and then in another gives two undo steps.

## Tasks

1. **Figma:** desktop and phone screens "The speed of a movement", in group C, linked and on the map.
2. **Score** (`tempo.ts`, `types.ts`, `edit.ts`): `speedInTitle(title): number | undefined`, `bpmAt(score, measure): number`, `temposOf(score): TempoAt[]`, `secondsLong(score): number`, `setTempoFrom(score, measure, bpm): Score`. `joinMovement` keeps the speed of the movement after.
3. **Reading** (`readMusicXml.ts`, `sheetSong.ts`): speeds of movements, up to 15 minutes with slow titles, and raised by the same share past that.
4. **Saving** (`readDetails.ts`, `history.ts`, `longest.ts`, `newSong.ts`, `library.ts`): `Movement.bpm`, `settings.speeds`, undo in one step for one movement, lengths and beats that follow the movements.
5. **Sound** (`pace.ts`, `player.ts`, `stretchedSource.ts`, `usePlayback.ts`): `type Pace = { from: number; speed: number }[]`, `timeAt(pace, place)`, `placeAt(pace, time)`, `speedAt(pace, place)`.
6. **Playback** (`useScorePlayback.ts`, `practicePace.ts`, `PlaybackBar.tsx`): the pace of a performance, from its cuts.
7. **Recordings** (`voice.ts`, `useVoice.ts`, `useRecording.ts`): clicks and sung sound in the speed of the movement.
8. **Speed button** (`useSpeed.ts`, `SpeedPanel.tsx`), then **paper and text** (`musicxml.ts`, `musicBars.ts`).
9. **End to end:** two speeds shown, one changed while playing, kept after reloading. Then every check in `AGENTS.md`.
