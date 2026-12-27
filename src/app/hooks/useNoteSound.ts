import { useEffect, useRef } from 'react';
import { NoteSound } from '@/logic/audio/noteSound';
import { VOLUMES } from '@/logic/audio/sound';
import { useOpenProject } from '@/logic/project/projectStore';

/** Plays a note as the violin of the open song, unless someone turned that off. */
export function useNoteSound() {
  const { hearNotes = true, volumes } = useOpenProject().project.settings;
  const sound = useRef<NoteSound>(undefined);
  useEffect(() => () => sound.current?.close(), []);
  return (midi: number) => {
    if (!hearNotes) return;
    sound.current ??= new NoteSound();
    try {
      sound.current.play(midi, (volumes?.violin ?? VOLUMES.violin) / 100);
    } catch {
      // Without sound, as with no speakers, notes can still be written.
    }
  };
}
