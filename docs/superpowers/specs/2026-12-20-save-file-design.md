# Saving a song to a file, and showing what is saved where

Approved approach 2026-12-20.

## Why

Someone who opens a `.fortissimo` file from a computer can believe that the file itself is now being edited. It isn't: the song is copied into the browser, edits are saved there, and the file stays as it was. The status line adds to this, because right after opening it reads "Copy saved today". "Save a copy" also downloads another file every time, so one song ends up as `song`, `song (2)`, `song (3)`.

## Goals

- The song in the browser stays the thing that is edited and saved automatically, on every device. This is what phone and tablet apps do.
- Opening a file reads as adding a song: a short notice that the song was added and that changes are saved in the browser, not in the file.
- The status line shows two separate facts:
  - whether the latest changes are saved in the browser ("Saving…", saved, or not saved),
  - whether the file has them: no file yet, file up to date, or file behind.
- A "Save file" button with a save icon replaces "Save a copy" on the status line. Everything that saves the open song uses the same name: the status line, the Export panel row, the copy reminder, the save problem notice, the bigger-screen notice and the leave dialog.
- Ctrl+S and Cmd+S save the file whenever a song is open, and are listed in "All shortcuts".
- What "Save file" does depends on what is available, checked in this order:
  1. **Writing to a file (Chrome and Edge on a computer, and anywhere else `showSaveFilePicker` exists).** A song opened from a file, by the picker or by dropping it, stays linked to that file. "Save file" writes over it, after the permission prompt of the browser. A song with no linked file gets a save dialog the first time, and is linked to the chosen file from then on.
  2. **Sharing (phones and tablets where `navigator.canShare` accepts the file).** "Save file" opens the share sheet, where "Save to Files" is.
  3. **Otherwise a download**, as now.
- After any of the three succeeds, the file counts as up to date. A cancelled dialog or share sheet changes nothing and shows no error.

## Non-goals

- Saving to the file automatically after each edit. A song with recordings is tens of MB.
- Reading the file again when it changed outside the app.
- Recognising that a file being opened is already a song in the browser. It is added again, as now.
- "Save music" on the Your music page, which puts several songs into one file. It stays a download.
- Replacing "your computer" in the other texts with words that fit phones.

## Anti-goals

- Two different models depending on the device. Linking is only a better "Save file"; the song lives in the browser everywhere.
- Losing changes because a write failed: a failed write leaves the status at "file behind" and shows the problem.

## Constraints

- The link to a file is a `FileSystemFileHandle`, kept in IndexedDB beside the song and never in a `.fortissimo` file. It is optional, so songs from earlier versions keep opening and `VERSION` stays as it is. `readDetails.ts` is not involved, since nothing new comes from files.
- Permission to write lasts for a visit at most. Asking for it again needs a click or a key press, which "Save file" and Ctrl+S are.
- A linked file that was moved or deleted: the save dialog opens again and the song is linked to the new file.
- A handle from a dropped file has to be taken during the drop event itself.
- A file with several pieces is not linked to any of them.
- Sharing must start within a few seconds of the tap. If building the file takes longer and sharing is refused, the file is downloaded instead.
- The file is built only when saving, as now, so no extra copies of recordings stay in memory.
- The content security policy doesn't change: nothing here contacts another site.
- Drawn in Figma first: the status line in each state, the Save file button with the icon, the notice after opening a file, and the shortcuts list. Text in `en.json`, in the teacher voice.
- Status text needs 7:1 contrast in Dark and Light, the button a 44 px target on touch, and its accessible name includes "Save file".

## Approaches

1. Make the library model clear everywhere, with "Save a copy" still a download.
2. **Approach 1, plus "Save file" writing to the same file where that is possible (picked).** The person added: a save icon by the words "Save file", Ctrl+S, and the share sheet where writing isn't possible.
3. Edit the file directly with autosave to it. Dropped: only Chrome and Edge can do it, so iPads would get a different and lesser model.

## Left to the builder

- Exact wording and layout, settled in Figma.
- My call: the share sheet is used only on touch devices. On a Mac in Safari the share sheet has no plain "save to disk", so a download serves better there.
- My call: Chrome on Android may refuse to share a `.fortissimo` file, because only some file types are allowed. `canShare` answers that, and a refusal means a download. To be checked on a device.
- My call: where the notice after opening a file goes (a notice on the practice page, shown once per opened file).
- Tests: unit tests with fake handles; end to end with `showSaveFilePicker` and `showOpenFilePicker` replaced by handles from the private file system of the browser, and `navigator.share` replaced by a recorder.
