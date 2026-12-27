import type { PencilColour } from '@claudiamatosa/fortissimo-core/score/marks';
import { useState } from 'react';
import { useOpenProject, useProjectStore } from '@/logic/project/projectStore';

export type PencilTool = 'draw' | 'words' | 'rub';

/** Whether someone is writing on the music, and with what. */
export function usePencil() {
  const { changeSettings } = useProjectStore();
  const { project } = useOpenProject();
  const [on, setOn] = useState(false);
  const [tool, setTool] = useState<PencilTool>('draw');
  const [colour, setColour] = useState<PencilColour>('red');
  const open = () => {
    setOn(true);
    setTool('draw');
    // Or what is written would disappear at once.
    if (project.settings.pencil === false) changeSettings({ pencil: true });
  };
  const close = () => setOn(false);
  return {
    on,
    tool,
    colour,
    open,
    close,
    toggle: on ? close : open,
    /** Choosing a tool again goes back to drawing. */
    choose: (next: PencilTool) => setTool(next === tool ? 'draw' : next),
    /** Words stay words in another colour, and nothing is rubbed out in a colour. */
    take: (next: PencilColour) => {
      setColour(next);
      if (tool === 'rub') setTool('draw');
    },
  };
}

export type Pencil = ReturnType<typeof usePencil>;
