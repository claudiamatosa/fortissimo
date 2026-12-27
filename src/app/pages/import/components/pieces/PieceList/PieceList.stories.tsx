import type { Meta, StoryObj } from '@storybook/react-vite';
import { PIECES } from '@/logic/pieces/catalogue';
import { PieceList } from './PieceList';

export default { title: 'App/Pages/Import/Pieces/PieceList', parameters: { width: 1032 } } satisfies Meta;

export const Default: StoryObj = { render: () => <PieceList pieces={[...PIECES]} onChoose={() => {}} /> };
