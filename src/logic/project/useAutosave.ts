import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { Library } from './library';
import type { SaveStatus } from './projectStore';
import type { Project } from './types';

const noRoom = async () => false;

/**
 * Keeps the library up to date with the open song, one write at a time.
 * When the browser is full, `makeRoom` may delete something less important and say that it did.
 */
export function useAutosave(library: Library, project?: Project, makeRoom: () => Promise<boolean> = noRoom) {
  const [status, setStatus] = useState<SaveStatus>('saved');
  /** The latest version of each song still to be written. */
  const waiting = useRef(new Map<string, Project>());
  const opened = useRef<Project>(undefined);
  const writing = useRef(false);

  const write = useCallback(async () => {
    if (writing.current) return;
    writing.current = true;
    try {
      for (let next = first(waiting.current); next; next = first(waiting.current)) {
        setStatus('saving');
        try {
          await library.save(next);
        } catch (error) {
          if (!isFull(error) || !(await makeRoom().catch(() => false))) throw error;
          await library.save(next);
        }
        if (waiting.current.get(next.id) === next) waiting.current.delete(next.id);
      }
      setStatus('saved');
    } catch (error) {
      console.error(error);
      setStatus(isFull(error) ? 'no-space' : 'blocked');
    } finally {
      writing.current = false;
    }
  }, [library, makeRoom]);

  // Before the browser paints, so a change is never shown as saved while it is not.
  useLayoutEffect(() => {
    if (!project || project === opened.current) return;
    waiting.current.set(project.id, project);
    void write();
  }, [project, write]);

  /** Call before showing a song that came from the library. */
  const alreadySaved = useCallback((song: Project) => {
    opened.current = song;
  }, []);
  const forget = useCallback((id: string) => void waiting.current.delete(id), []);

  return { status, retry: write, alreadySaved, forget };
}

const isFull = (error: unknown) => (error as Error | null)?.name === 'QuotaExceededError';

const first = (waiting: Map<string, Project>) => waiting.values().next().value;
