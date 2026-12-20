import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { type TickItem, TickList } from './TickList';

export default { title: 'Design system/Forms/TickList', parameters: { width: 520 } } satisfies Meta;

const PIECES: TickItem[] = [
  { id: 'ode', label: 'Ode to Joy', detail: 'File saved today' },
  { id: 'north', label: 'Northbound', detail: '14 MB · No copy yet' },
  { id: 'minuet', label: 'Minuet in G', detail: '3 MB · No copy yet' },
];

function Working({ items, starts }: { items: TickItem[]; starts: string[] }) {
  const [ticked, setTicked] = useState(starts);
  return (
    <TickList
      label="Pieces"
      all={`All ${items.length} pieces`}
      items={items}
      ticked={ticked}
      onChange={setTicked}
      names
    />
  );
}

export const SomeTicked: StoryObj = { render: () => <Working items={PIECES} starts={['north', 'minuet']} /> };
export const AllTicked: StoryObj = { render: () => <Working items={PIECES} starts={PIECES.map(({ id }) => id)} /> };
export const LongList: StoryObj = {
  render: () => (
    <Working
      items={Array.from({ length: 9 }, (_, i) => ({ id: String(i), label: `Piece ${i + 1}`, detail: `${i + 2} MB` }))}
      starts={['1']}
    />
  ),
};
export const WithOneUnavailableAndAChoice: StoryObj = {
  render: () => (
    <Working
      items={[
        { id: 'green', label: 'Greensleeves', detail: 'New' },
        { id: 'minuet', label: 'Minuet in G', detail: 'Differs from the one here', extra: <em>Keep both</em> },
        { id: 'ode', label: 'Ode to Joy', detail: 'Already here, and the same', unavailable: true },
      ]}
      starts={['green', 'minuet']}
    />
  ),
};
