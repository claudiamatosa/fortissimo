import { setTempoFrom } from '@claudiamatosa/fortissimo-core/score/edit';
import { speedFor, TEMPOS, tempoName, tempoRange } from '@claudiamatosa/fortissimo-core/score/tempo';
import { useT } from '@/i18n/useT';
import { ownSpeed, practiceSpeed } from '@/logic/project/practicePace';
import { useOpenProject, useProjectStore } from '@/logic/project/projectStore';
import type { Movements } from './useMovements';

/** The slowest and fastest tempo that can be given to a song, in beats a minute. */
const TEMPO = { least: 40, most: 200 };

interface SpeedOptions {
  composing?: boolean;
  /** For the speed of the movement that is playing or selected. */
  movements?: Movements;
}

/**
 * The speed of the open song, or of one movement in it, in beats a minute, and the tempo names within reach. While
 * composing, it is the tempo of the music itself, for practice and on paper, so there is no original to go back to.
 */
export function useSpeed({ composing = false, movements }: SpeedOptions = {}) {
  const t = useT();
  const { changeScore, changeSettings } = useProjectStore();
  const { project, score } = useOpenProject();
  // A recording has one speed, also where someone has started movements in it.
  const movement = project.sheet && movements?.parts[movements.current];
  const measure = movement?.measure ?? 0;
  const songBpm = ownSpeed(project, score, measure);
  const speed = practiceSpeed(project.settings, measure);
  const range = tempoRange(songBpm);
  const { own } = range;
  const { least, most } = composing ? TEMPO : range;
  const bpm = speed === 1 ? own : Math.round(songBpm * speed);
  const practise = (next: number) =>
    changeSettings(movement ? { speeds: { ...project.settings.speeds, [measure]: next } } : { speed: next });
  const change = (value: number) => {
    if (value < least || value > most) return;
    if (!composing) return practise(speedFor(value, songBpm));
    changeScore(setTempoFrom(score, measure, value));
    if (speed !== 1) practise(1);
  };
  const presets = TEMPOS.filter((tempo) => tempo.bpm >= least && tempo.bpm <= most && (composing || tempo.bpm !== own));
  const options = [
    ...(composing ? [] : [{ value: 'original', label: t('speed.original'), detail: String(own), bpm: own }]),
    ...presets.map((tempo) => ({
      value: tempo.name as string,
      label: t(`tempo.${tempo.name}`),
      detail: String(tempo.bpm),
      bpm: tempo.bpm,
    })),
  ].sort((a, b) => a.bpm - b.bpm);
  return {
    bpm,
    name: t(`tempo.${tempoName(bpm)}`),
    /** The name of the movement it is for. */
    of: movement?.label,
    least,
    most,
    options,
    chosen: speed === 1 && !composing ? 'original' : (presets.find((tempo) => tempo.bpm === bpm)?.name ?? ''),
    change,
    choose: (value: string) => change(options.find((option) => option.value === value)!.bpm),
  };
}
