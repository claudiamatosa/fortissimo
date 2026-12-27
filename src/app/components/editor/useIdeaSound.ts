import { SAMPLE_RATE } from '@claudiamatosa/fortissimo-core/audio/types';
import { totalLength } from '@claudiamatosa/fortissimo-core/score/bars';
import { evenGrid } from '@claudiamatosa/fortissimo-core/score/grid';
import { perform } from '@claudiamatosa/fortissimo-core/score/performance';
import { useEffect, useRef, useState } from 'react';
import { arrangeSide } from '@/logic/audio/arrange';
import { Player } from '@/logic/audio/player';
import { renderViolin } from '@/logic/audio/render';
import { VOLUMES } from '@/logic/audio/sound';
import type { Idea } from '@/logic/project/kept';
import { isShortLength, RING } from '@/logic/project/longest';
import { useOpenProject, useProjectStore } from '@/logic/project/projectStore';
import { readVoice } from '@/logic/project/takes';
import { mixVoice } from '@/logic/recording/voice';

/** Plays one idea at a time: the notes on the violin, and the voice where there is one. */
export function useIdeaSound() {
  const { readVoices } = useProjectStore();
  const { project, score } = useOpenProject();
  const [playing, setPlaying] = useState<number>();
  const now = useRef<{ player?: Player; timer?: ReturnType<typeof setTimeout> }>(undefined);

  const stop = () => {
    const { player, timer } = now.current ?? {};
    clearTimeout(timer);
    player?.close();
    now.current = undefined;
    setPlaying(undefined);
  };
  useEffect(
    () => () => {
      clearTimeout(now.current?.timer);
      now.current?.player?.close();
      now.current = undefined;
    },
    [],
  );

  const play = async ({ id, kept }: Idea) => {
    stop();
    // In the tempo of the song, as it would be in the score.
    const music = { ...kept.score, bpm: score.bpm };
    if (!isShortLength(totalLength(music), music.bpm)) return;
    setPlaying(id);
    const session: NonNullable<typeof now.current> = {};
    now.current = session;
    const grid = evenGrid(music);
    const length = grid.beats.at(-1)! + RING;
    const { notes, cuts, duration } = perform(music, grid, length, true);
    const { pieces = [] } = kept;
    const sounds: Record<string, Float32Array> = {};
    const { voice: isHeard = true, volumes } = project.settings;
    if (pieces.length && isHeard) {
      // Without the voice, the notes are still worth hearing.
      const files = await readVoices().catch(() => ({}) as Record<string, ArrayBuffer>);
      for (const name of new Set(pieces.map((piece) => piece.take)))
        if (files[name]) sounds[name] = await readVoice(files[name]);
    }
    // Something else was started in the meantime.
    if (now.current !== session) return;
    const voice = mixVoice(pieces, project.takes ?? [], sounds, { grid }, length);
    const player = new Player(
      {
        violin: { channels: [renderViolin(notes, duration, SAMPLE_RATE / 2)], sampleRate: SAMPLE_RATE / 2 },
        voice: { channels: [cuts.length > 1 ? arrangeSide(voice, cuts, duration) : voice], sampleRate: SAMPLE_RATE },
      },
      duration,
    );
    session.player = player;
    const level = { ...VOLUMES, ...volumes };
    player.setLevels({ violin: level.violin / 100, voice: Object.keys(sounds).length ? level.voice / 100 : 0 });
    await player.play();
    if (now.current !== session) return player.close();
    const end = Math.max(0, ...notes.map((note) => note.end));
    session.timer = setTimeout(stop, (end + 0.5) * 1000);
  };

  return {
    playing,
    stop,
    toggle: (idea: Idea) => {
      if (playing === idea.id) return stop();
      play(idea).catch((error) => {
        console.warn('An idea could not be played', error);
        stop();
      });
    },
  };
}
