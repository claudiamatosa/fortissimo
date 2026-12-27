import type { Meta, StoryObj } from '@storybook/react-vite';
import type { VoicePoint } from '@/logic/recording/voice';
import { VoiceLines } from './VoiceLines';

export default { title: 'App/Editor/VoiceLines' } satisfies Meta;

const line = Array.from({ length: 80 }, (_, i): VoicePoint => [i * 48, 71 + 3 * Math.sin(i / 8)]);
const measure = { start: 0, end: 3840, left: 0, inner: 20, right: 400, top: 40, gap: 10 };

export const Default: StoryObj = {
  render: () => (
    <div style={{ position: 'relative', height: 120 }}>
      <VoiceLines lines={[line]} measures={[measure]} anchors={[]} fifths={0} />
    </div>
  ),
};
