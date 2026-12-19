# Editing movements, and going to each one

Approved approach 2026-12-19. Follows [the movements design](2026-12-18-movements-design.md), whose stages 1 and 2 (finding movements in MusicXML, PDFs and pictures) are deployed.

## Why

Reading finds most movements, but not every one: a heading can be missed, read wrongly, or found where there is none. People need to fix that. People who write a piece in several movements in Compose also need to start them. In a long piece with movements, getting to the third movement means scrolling through the first two.

## Goals

- In Arrange and in Compose, for the bar of the selected note or rest:
  - start a movement there,
  - name or rename it (the name is optional),
  - join it to the one before, which removes it.
- Selecting a heading on the music selects the first note under it and puts the cursor in its name box.
- In Compose, the key menu changes the key of the movement the selected note is in. Without movements, or with nothing selected, it changes the key of the piece as it does now.
- Going to each movement:
  - a "Movements" menu by the playback controls, in practice and in the editor, only for pieces with movements. Choosing one scrolls the music there and playback goes on from there. In the editor it also selects the first note of the movement.
  - keys: Page Down and Page Up go to the next and the previous movement. They are listed in "All shortcuts".
- Adding or removing a bar keeps every movement on its own bar. Removing the first bar of a movement moves its start to the next bar, unless another movement starts there.

## Non-goals

- Repeating a whole movement from the Repeat menu.
- Reordering or moving movements.
- Changing the time signature of one movement.

## Constraints

- Every change goes through `src/core/score/edit.ts` and can be undone.
- Movements stay as `score.movements` (`measure`, `title?`, `key?`), so saved files and `readDetails.ts` don't change.
- A new movement keeps the key at its bar, so it gets no `key` of its own. A key set later on a movement is stored on it, and a movement whose key matches the one before it loses its `key`.
- Drawn in Figma first: the Movement section of the Selected panel, the Movements menu in practice and in the editor, and the shortcuts list.
- All text goes in `en.json`, in the teacher voice. The keys must work with screen readers, and the menu must work with touch.

## Approaches

1. **A Movement section in the Selected panel (picked).** It works on the bar of the selected note, as the repeat signs do, so it is the same in Arrange and Compose.
2. A panel listing every movement. This needs a new panel and a way to choose a bar from a list.
3. Typing into the headings on the music. This can't start a movement, and it is weak with keyboards and screen readers.

The person picked 1, and asked for both the menu and the keys for going to movements.

## Left to the builder

- The exact layout and wording, settled in Figma.
- Where the Movements menu sits on a phone in practice.
- What Page Up does in the middle of a movement. My call: it goes to the start of that movement, and from there to the one before, as in a music player.
