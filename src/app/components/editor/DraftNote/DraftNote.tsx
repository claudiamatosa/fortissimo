import type { Alter } from '@claudiamatosa/fortissimo-core/score/types';

/** Lines of a 20-unit icon, so the accidentals match the toolbar. */
const ACCIDENTALS: Record<Alter, string> = {
  '-1': 'M7.5 3V16.5C9.5 15.2 12.1 13.7 12.5 11.7C13 9 9.5 8.5 7.5 10.5',
  0: 'M7.5 3V14L12.5 12.2M12.5 17V6L7.5 7.8',
  1: 'M8 3.5V17M12.2 3V16.5M5.5 8.3L14.7 6.3M5.5 13.5L14.7 11.5',
};
const STEM = 3.5;

interface DraftNoteProps {
  /** In sixteenths, as one written note. */
  length: number;
  alter?: Alter;
  /** Lines and spaces above the middle line. */
  height: number;
}

/** One note, drawn around its head. A unit is the distance between two staff lines. */
export function DraftNote({ length, alter, height }: DraftNoteProps) {
  const hasDot = length % 3 === 0;
  const value = hasDot ? (length * 2) / 3 : length;
  const isOpen = value >= 8;
  const up = height < 0;
  const flags = { 2: 1, 1: 2 }[value] ?? 0;
  const isOnLine = height % 2 === 0;
  const ledgers = [];
  for (let line = 6; line <= Math.abs(height); line += 2)
    ledgers.push(((Math.abs(height) - line) / 2) * Math.sign(height));

  return (
    <g data-shape={`note-${length}`}>
      {ledgers.map((y) => (
        <path key={y} d={`M-1.1 ${y}H1.1`} strokeWidth={0.13} />
      ))}
      <ellipse
        rx={value === 16 ? 0.75 : 0.6}
        ry={0.42}
        transform="rotate(-20)"
        fill={isOpen ? 'none' : 'currentColor'}
        strokeWidth={isOpen ? 0.2 : 0.05}
      />
      {value < 16 && (
        <g transform={up ? undefined : 'rotate(180) scale(-1 1) translate(-1.16 0)'}>
          <path d={`M0.58 -0.15V${-STEM}`} strokeWidth={0.13} />
          {Array.from({ length: flags }, (_, i) => (
            <path
              // biome-ignore lint/suspicious/noArrayIndexKey: a flag is its place on the stem.
              key={i}
              d={`M0.58 ${i * 0.85 - STEM}c0.1 0.9 1.2 1 0.75 2.3`}
              strokeWidth={0.22}
            />
          ))}
        </g>
      )}
      {hasDot && <circle cx={1.25} cy={isOnLine ? -0.5 : 0} r={0.2} fill="currentColor" stroke="none" />}
      {alter !== undefined && (
        <path d={ACCIDENTALS[alter]} transform="translate(-3.1 -1.55) scale(0.155)" strokeWidth={1.3} />
      )}
    </g>
  );
}
