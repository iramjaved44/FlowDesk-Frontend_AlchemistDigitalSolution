import { DependencyList, useCallback, useEffect, useRef, useState } from 'react';

/**
 * Tiny data-fetching hook: { data, loading, error, reload, setData }.
 * `reload()` shows the skeleton again, `reload(true)` refreshes silently in the background.
 */
export function useAsync<T>(fn: () => Promise<T>, deps: DependencyList) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const silent = useRef(false);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  useEffect(() => {
    let cancelled = false;
    if (!silent.current) setLoading(true);
    setError(null);
    fnRef
      .current()
      .then((d) => !cancelled && setData(d))
      .catch((e: unknown) => !cancelled && setError(e instanceof Error ? e.message : 'Something went wrong'))
      .finally(() => {
        silent.current = false;
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  const reload = useCallback((quiet = false) => {
    silent.current = quiet;
    setTick((t) => t + 1);
  }, []);

  return { data, setData, loading, error, reload };
}
