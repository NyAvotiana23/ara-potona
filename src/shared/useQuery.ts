import { useEffect, useState, type DependencyList } from 'react';
import { create } from 'zustand';
import { reportError } from '@/shared/errors';

const useRevision = create<{ n: number }>(() => ({ n: 0 }));

/** Call after any write so every mounted query reloads (Ionic keeps tab pages alive). */
export const invalidate = () => useRevision.setState((s) => ({ n: s.n + 1 }));

/** Runs `fn` on mount, when `deps` change and after every `invalidate()`. */
export function useQuery<T>(fn: () => Promise<T>, deps: DependencyList) {
  const revision = useRevision((s) => s.n);
  // Previous data stays on screen while a refetch runs: no flicker between filters.
  const [state, setState] = useState<{ data?: T; error?: unknown; loading: boolean }>({
    loading: true,
  });

  useEffect(() => {
    let live = true;
    fn().then(
      (data) => live && setState({ data, loading: false }),
      (error: unknown) => {
        reportError(error);
        if (live) setState({ error, loading: false });
      },
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revision, ...deps]);

  return state;
}
