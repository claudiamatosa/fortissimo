# Reading the music without seeing it

Practice works with a screen reader as well as with the eyes. Every control has a name, and everything can be done with the keyboard. The music itself can be read note by note, in words.

## On the drawn score

The score is one picture to a screen reader, named "Full violin score for…", with a hint about Music as text. Once the score has the focus, Left and Right go to the next or previous note, and playback moves there. The note is played, and read out in full:

> A4, crotchet, open string on the A string, down bow, slur begins, loud, tied to the next, Bar 3, beat 2

That is the pitch, the length (and the tuplet it is in), the finger and string, any grace notes, the symbols on the note, where slurs and hairpins begin or end, the loudness where it is written, and a tie ("tied to the next", and "held from the one before" on the note that is held over, as it isn't played again), then the place. Finger and string are always said, whatever Finger numbers is set to, as they come from the same working out as Playing help. A note too low for a violin has none.

Nothing is read out while the music plays, so that it never talks over the music. When playback stops, the place is: "Stopped at Bar 12 of 20 · Beat 3".

## Music as text

The Music as text switch, in Playing help under Show (and under More on phones), shows the music in words in place of the drawn score. It's kept in the browser for every song, not with each song, since someone who needs it needs it everywhere. A screen reader reads the hint below the switch with its name. It works on the full screen too.

The text has a heading of its own, "Music as text", then a heading for each movement with a name and for each bar, so a screen reader can move through the piece by heading. At the start, and wherever they change, it gives the key, the time signature and, at the start, the speed: "D major, 4 crotchets in a bar, 96 beats a minute". Under each bar heading come the signs at its start (start repeat, first ending), a list of its notes and rests, then the signs at its end (end repeat, D.C., To Coda).

Each note is a button, named as on the score but with only the beat, as the heading gives the bar. Pressing one moves playback there and plays the note. While playing, the note that sounds is highlighted and marked as current, and kept in view when Follow the notes is on. Left and Right still go from note to note, and the focus goes with them, so the button reads out the note.

With both violins shown, each bar has a list for Violin 1 and one for Violin 2. Pressing a note of the other violin opens it. With one violin shown, there is one list.

The words are in `useItemText`, from the facts that `src/core/score/noteFacts.ts` and `musicBars.ts` collect. `MusicText` and `MusicBar` show them. The words of every note are worked out once for each version of the score, and only the bar with the sounding note is drawn again while playing, and bars out of view are left until they are scrolled to, so long pieces stay quick.
