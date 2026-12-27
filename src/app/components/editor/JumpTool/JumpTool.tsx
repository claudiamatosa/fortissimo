import type { MeasureSign } from '@claudiamatosa/fortissimo-core/score/types';
import { useEffect, useId, useRef, useState } from 'react';
import { JUMPS } from '@/app/components/editor/jumps';
import { EditorTool } from '@/design-system/components/editor/EditorTool/EditorTool';
import { useT } from '@/i18n/useT';
import { cx } from '@/shared/text/cx';
import styles from './JumpTool.module.css';

const ENDINGS = ['', '-al-fine', '-al-coda'] as const;
const AFTER = { '': 'jump.on', '-al-fine': 'jump.fine', '-al-coda': 'jump.coda' } as const;

interface JumpToolProps {
  /** Back to the beginning, or back to the sign. */
  kind: 'dc' | 'ds';
  /** The measure it is for, counted from 0. Without one there is nothing to change. */
  measure?: number;
  /** The signs of that measure. */
  signs: MeasureSign[];
  onChoose: (sign: MeasureSign) => void;
}

/** Opens what can happen after a jump. The choices are one sheet with the tool, across the whole panel. */
export function JumpTool({ kind, measure, signs, onChoose }: JumpToolProps) {
  const t = useT();
  const id = useId();
  const tool = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLFieldSetElement>(null);
  const [open, setOpen] = useState(false);
  const isOpen = open && measure !== undefined;
  // At the end of a long panel, what opens is often out of sight.
  useEffect(() => {
    if (isOpen) sheet.current!.scrollIntoView?.({ block: 'nearest' });
  }, [isOpen]);
  const choices = ENDINGS.map((ending) => ({ sign: `${kind}${ending}` as const, after: t(AFTER[ending]) }));
  const close = () => {
    setOpen(false);
    tool.current!.focus();
  };
  return (
    <>
      <span className={cx(styles.tool, isOpen && styles.open)}>
        <EditorTool
          ref={tool}
          surface="dark"
          text={JUMPS[kind]}
          label={t(`jump.${kind}`)}
          selected={choices.some(({ sign }) => signs.includes(sign))}
          expanded={isOpen}
          disabled={measure === undefined}
          onClick={() => setOpen(!open)}
        />
      </span>
      {isOpen && (
        // biome-ignore lint/a11y/noNoninteractiveElementInteractions: Escape closes it from any of the choices.
        <fieldset
          ref={sheet}
          className={styles.sheet}
          aria-labelledby={id}
          onKeyDown={(event) => {
            if (event.key === 'Escape') close();
          }}
        >
          <h3 id={id}>{t(`jump.${kind}.title`)}</h3>
          {choices.map(({ sign, after }) => (
            <button
              key={sign}
              type="button"
              aria-pressed={signs.includes(sign)}
              onClick={() => {
                onChoose(sign);
                close();
              }}
            >
              <strong translate="no">{JUMPS[sign]}</strong> <span>{after}</span>
            </button>
          ))}
          <p>{t('repeats.hint', { measure: measure + 1 })}</p>
        </fieldset>
      )}
    </>
  );
}
