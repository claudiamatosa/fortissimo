import { useId } from 'react';
import { Switch } from '@/design-system/components/forms/Switch/Switch';
import styles from './SwitchList.module.css';

interface SwitchListProps {
  /** `describedBy` is the ID of text that explains a switch, read out after its name. */
  switches: { name: string; on: boolean; onChange: (on: boolean) => void; describedBy?: string }[];
  /** What it is on, as named in Figma. */
  surface?: 'paper' | 'dark';
}

/** Things to turn on or off, one on each line. */
export function SwitchList({ switches, surface }: SwitchListProps) {
  const id = useId();
  return (
    <ul className={styles.switches}>
      {switches.map(({ name, on, onChange, describedBy }, i) => (
        <li key={name}>
          <span id={`${id}-${i}`}>{name}</span>
          <Switch on={on} labelledBy={`${id}-${i}`} describedBy={describedBy} surface={surface} onChange={onChange} />
        </li>
      ))}
    </ul>
  );
}
