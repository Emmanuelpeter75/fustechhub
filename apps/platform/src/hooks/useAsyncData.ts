import { useCallback, useEffect, useState } from 'react';

type AsyncDataResult<T> = {
  data: T | null;
  error: string | null;
  isLoading: boolean;
  reload: () => void;
};

// Runs a loader when the component mounts and tracks its loading, error and data states.
// Pass a stable function (for example one defined at module level) so it is not re-run on every render.
export function useAsyncData<T>(loader: () => Promise<T>): AsyncDataResult<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    setIsLoading(true);
    setError(null);

    loader()
      .then((result) => {
        if (isCurrent) setData(result);
      })
      .catch((caught: unknown) => {
        if (isCurrent) {
          setError(caught instanceof Error ? caught.message : 'Something went wrong.');
        }
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [loader, reloadCount]);

  const reload = useCallback(() => setReloadCount((count) => count + 1), []);

  return { data, error, isLoading, reload };
}