import { useEffect, useRef, useState } from 'react';
import { countIn } from './countIn';
import { evenPace, type Pace } from './pace';
import { type Loop, type Playable, Player } from './player';

export interface Playback {
  playing: boolean;
  position: number;
  duration: number;
  /** How fast it plays along the way. Positions are in the seconds of the song at its own speed. */
  pace: Pace;
  /** While it counts in before the music: the beat that sounds, from 1, and how many there are. */
  counting?: { beat: number; of: number };
  /** Plays, after counting in where that is asked for; or pauses; or stops the count. */
  toggle: () => void;
  seek: (seconds: number) => void;
}

/** The clicks before the music starts at a position: how many, how far apart in seconds, and how loud from 0 to 1. */
export type CountBefore = (position: number) => { beats: number; seconds: number; level: number } | undefined;

/** Redrawing the page for every frame wastes power; 20 times a second looks the same. In seconds. */
const REDRAW_EVERY = 0.05;

const NORMAL = evenPace(1);

/** `tracks` must keep its identity between renders; a new object starts a new player. */
export function usePlayback(
  tracks: Record<string, Playable>,
  levels: Record<string, number>,
  duration: number,
  {
    startAt = 0,
    pace = NORMAL,
    loop,
    tones,
    countBefore,
  }: {
    startAt?: number;
    pace?: Pace;
    loop?: Loop;
    tones?: Record<string, number>;
    /** Counts in each time play is pressed. */
    countBefore?: CountBefore;
  } = {},
): Playback {
  const player = useRef<Player>(null);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(startAt);
  const place = useRef(startAt);
  const [counting, setCounting] = useState<{ beat: number; of: number }>();
  /** Stops the count that is going on. */
  const stopCount = useRef<() => void>(undefined);
  const endCount = () => {
    stopCount.current?.();
    stopCount.current = undefined;
    setCounting(undefined);
  };

  useEffect(() => {
    const current = new Player(tracks, duration);
    current.seek(place.current);
    player.current = current;
    return () => {
      place.current = current.position;
      current.close();
      setPlaying(false);
      stopCount.current?.();
      stopCount.current = undefined;
      setCounting(undefined);
    };
  }, [tracks, duration]);

  const levelKey = JSON.stringify(levels);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new player needs its levels too.
  useEffect(() => player.current?.setLevels(JSON.parse(levelKey)), [levelKey, tracks, duration]);

  const toneKey = JSON.stringify(tones ?? {});
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new player needs its tones too.
  useEffect(() => player.current?.setTones(JSON.parse(toneKey)), [toneKey, tracks, duration]);

  const paceKey = JSON.stringify(pace);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new player needs the speeds too.
  useEffect(() => player.current?.setPace(JSON.parse(paceKey)), [paceKey, tracks, duration]);

  const [from, to] = [loop?.from, loop?.to];
  // biome-ignore lint/correctness/useExhaustiveDependencies: and what to repeat.
  useEffect(
    () => player.current?.setLoop(from === undefined || to === undefined ? undefined : { from, to }),
    [from, to, tracks, duration],
  );

  useEffect(() => {
    if (!playing) return;
    let frame = requestAnimationFrame(function tick() {
      const current = player.current!;
      if (current.position >= duration) {
        current.pause();
        current.seek(0);
        setPlaying(false);
      }
      const now = current.position;
      setPosition((shown) => (Math.abs(now - shown) < REDRAW_EVERY ? shown : now));
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, duration]);

  return {
    playing,
    position,
    duration,
    pace,
    ...(counting && { counting }),
    toggle: () => {
      const current = player.current!;
      // Pressed again while it counts: nothing plays.
      if (stopCount.current) return endCount();
      if (playing) {
        current.pause();
        setPosition(current.position);
        setPlaying(false);
        return;
      }
      const count = countBefore?.(current.position);
      if (!count || count.beats < 1) {
        void current.play();
        setPlaying(true);
        return;
      }
      stopCount.current = countIn({
        ...count,
        onBeat: (beat) => setCounting({ beat, of: count.beats }),
        onEnd: () => {
          stopCount.current = undefined;
          setCounting(undefined);
          // The player may have been replaced while it counted.
          void player.current?.play();
          setPlaying(true);
        },
      });
      setCounting({ beat: 1, of: count.beats });
    },
    seek: (seconds) => {
      player.current!.seek(seconds);
      setPosition(seconds);
    },
  };
}
