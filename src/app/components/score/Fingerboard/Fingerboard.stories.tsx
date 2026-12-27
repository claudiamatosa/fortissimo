import { placesFor } from '@claudiamatosa/fortissimo-core/score/strings';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Fingerboard } from './Fingerboard';

export default { title: 'App/Score/Fingerboard', parameters: { width: 260 } } satisfies Meta;

export const OneNote: StoryObj = {
  render: () => <Fingerboard midi={67} places={[{ string: 'D', finger: 3, position: 1 }]} current="D" />,
};
export const EveryString: StoryObj = {
  render: () => <Fingerboard midi={69} places={placesFor({ midi: 69 }, 0)} current="D" />,
};
export const HighOnE: StoryObj = {
  render: () => <Fingerboard midi={98} places={placesFor({ midi: 98 }, 0)} current="E" />,
};
export const OpenString: StoryObj = {
  render: () => <Fingerboard midi={69} places={[{ string: 'A', finger: 0, position: 1 }]} current="A" />,
};
