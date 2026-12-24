import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Button } from '@/design-system/components/actions/Button/Button';
import { BottomSheet } from './BottomSheet';

export default { title: 'Design system/Feedback/BottomSheet' } satisfies Meta;

function Example({ inside }: { inside?: boolean }) {
  const [isOpen, setOpen] = useState(true);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open</Button>
      {isOpen && (
        <BottomSheet
          title={inside ? 'Level' : 'Speed'}
          closeLabel="Close"
          onClose={() => setOpen(false)}
          tall={inside}
          back={inside ? { label: 'Back to More', onClick: () => {} } : undefined}
        >
          <p>The choices are here.</p>
        </BottomSheet>
      )}
    </>
  );
}

export const Default: StoryObj = { render: () => <Example /> };

export const Inside: StoryObj = { render: () => <Example inside /> };
