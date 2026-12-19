import { useState } from 'react';
import { useMediaQuery } from '@/shared/hooks/useMediaQuery';

export interface PanelState {
  open: boolean;
  onOpen: (open: boolean) => void;
  inert?: boolean;
}

/**
 * Which panels beside the score are open. Small computers and tablets start with only the tools, and tablets held
 * upright have room for one panel, so opening one collapses the other.
 */
export function usePanels(): { add: PanelState; selected: PanelState } {
  const isLarge = useMediaQuery('(min-width: 1200px)');
  const hasRoom = useMediaQuery('(min-width: 1101px)');
  const [open, setOpen] = useState({ add: true, selected: isLarge });
  const both = hasRoom || !open.add || !open.selected;
  return {
    add: {
      open: open.add && both,
      onOpen: (add) => setOpen(({ selected }) => ({ add, selected: selected && (hasRoom || !add) })),
    },
    selected: {
      open: open.selected,
      onOpen: (selected) => setOpen(({ add }) => ({ selected, add: add && (hasRoom || !selected) })),
    },
  };
}
