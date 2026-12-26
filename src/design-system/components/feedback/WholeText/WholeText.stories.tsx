import type { Meta, StoryObj } from '@storybook/react-vite';
import { WholeText } from './WholeText';

export default { title: 'Design system/Feedback/WholeText' } satisfies Meta;

const NAME = 'Twenty-Four Progressive Lessons for the Violin, Opus 35, from the first to the last';

/** Hover or press the words to see all of them. */
export const Cut: StoryObj = {
  render: () => (
    <div style={{ width: 220, padding: 40, font: 'var(--type-heading-item)' }}>
      <WholeText text={NAME} />
    </div>
  ),
};

export const Fits: StoryObj = {
  render: () => (
    <div style={{ width: 260, padding: 40, font: 'var(--type-heading-item)' }}>
      <WholeText text="Ode to Joy" />
    </div>
  ),
};
