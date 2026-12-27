import type { Meta, StoryObj } from '@storybook/react-vite';
import { pieceOf } from '@/logic/pieces/catalogue';
import { PieceSheet } from './PieceSheet';

export default { title: 'App/Pages/Songs/Welcome/PieceSheet', parameters: { width: 300 } } satisfies Meta;

export const Default: StoryObj = {
  render: () => <PieceSheet piece={pieceOf('ode-to-joy')!} onChoose={() => {}} />,
};
