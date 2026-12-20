import { useId } from 'react';
import { Switch } from '@/design-system/components/forms/Switch/Switch';
import styles from './SwitchList.module.css';

interface SwitchListProps {
  switches: { name: string; on: boolean; onChange: (on: boolean) => void }[];
  /** What it is on, as named in Figma. */
  surface?: 'paper' | 'dark';
}

/** Things to turn on or off, one on each line. */
export function SwitchList({ switches, surface }: SwitchListProps) {
  const id = useId();
  return (
    <ul className={styles.switches}>
      {switches.map(({ name, on, onChange }, i) => (
        <li key={name}>
          <span id={`${id}-${i}`}>{name}</span>
          <Switch on={on} labelledBy={`${id}-${i}`} surface={surface} onChange={onChange} />
        </li>
      ))}
    </ul>
  );
}
