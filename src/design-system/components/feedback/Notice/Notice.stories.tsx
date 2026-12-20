import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '@/design-system/components/actions/Button/Button';
import { Notice } from './Notice';

export default { title: 'Design system/Feedback/Notice' } satisfies Meta;

export const Default: StoryObj = {
  render: () => (
    <Notice title="What went wrong" actions={<Button appearance="primary">Next thing to try</Button>}>
      Why it happened, and what to do about it.
    </Notice>
  ),
};
export const Reminder: StoryObj = {
  render: () => (
    <Notice
      kind="reminder"
      title="What is worth doing"
      actions={
        <>
          <Button appearance="quiet">Not now</Button>
          <Button appearance="on-dark">Do it</Button>
        </>
      }
    >
      Why, in a few words.
    </Notice>
  ),
};
