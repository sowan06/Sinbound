/**
 * Data hooks. These wrap the query layer with load/refresh state so screens
 * stay declarative and re-fetch when the app regains focus (important because
 * logging on one screen changes what another screen shows).
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';

export interface AsyncState<T> {
  data: T;
  loading: boolean;
  error: Error | null;
  reload: () => void;
}

/**
 * Runs `fetcher` against the database on focus and exposes a manual reload.
 * `deps` behaves like a useEffect dependency list.
 */
export function useQuery<T>(
  fetcher: (db: SQLiteDatabase) => Promise<T>,
  initial: T,
  deps: unknown[] = []
): AsyncState<T> {
  const db = useSQLiteContext();
  const [data, setData] = useState<T>(initial);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [nonce, setNonce] = useState(0);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  // `deps` is a variable-length array, which React cannot verify statically.
  // Serialising it gives a single stable string that changes exactly when the
  // caller's values do, keeping the dependency graph honest.
  const depsKey = JSON.stringify(deps);

  // Latest fetcher, kept in a ref so the focus effect below stays stable without
  // depending on the (recreated-every-render) callback identity. Refs may only
  // be written outside render, so the write happens in an effect.
  const fetcherRef = useRef(fetcher);
  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  // Refetch whenever the screen regains focus: logging data on one screen must
  // be reflected on the others.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      setLoading(true);
      fetcherRef
        .current(db)
        .then((result) => {
          if (!cancelled) {
            setData(result);
            setError(null);
          }
        })
        .catch((e: unknown) => {
          if (!cancelled) {
            setError(e instanceof Error ? e : new Error(String(e)));
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
      return () => {
        cancelled = true;
      };
      // `depsKey` stands in for the caller's dependency list; `nonce` forces a
      // refetch on manual reload. The linter cannot see through fetcherRef, so
      // it flags these as unnecessary — they are load-bearing.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [db, nonce, depsKey])
  );

  return { data, loading, error, reload };
}

/** Imperative helper for one-shot queries inside event handlers. */
export function useDb(): SQLiteDatabase {
  return useSQLiteContext();
}

/** Debounces a rapidly changing string — used by the food search box. */
export function useDebounced<T>(value: T, delay = 250): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}
