import type { Meta, StoryObj } from '@storybook/react-vite';
import { PieceCredit } from './PieceCredit';

export default { title: 'App/Credits/PieceCredit', parameters: { width: 900 } } satisfies Meta;

export const Default: StoryObj = { render: () => <PieceCredit starter="ode-to-joy" /> };
