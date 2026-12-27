import type { Meta, StoryObj } from '@storybook/react-vite';
import { PIECES } from '@/logic/pieces/catalogue';
import { PieceSheets } from './PieceSheets';

export default { title: 'App/Pages/Songs/Welcome/PieceSheets', parameters: { width: 1200 } } satisfies Meta;

export const Default: StoryObj = {
  render: () => (
    <div style={{ background: 'var(--background-app)', paddingTop: 20 }}>
      <PieceSheets pieces={PIECES} onChoose={() => {}} />
    </div>
  ),
};
