import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { api } from './api';

type Params = Record<string, string | number | boolean | null | undefined>;

/** Paged list from a whitelisted method that accepts start/page_length. Reloads when the screen gains focus. */
export function usePagedList<T>(method: string, params: Params = {}, pageLength = 20) {
  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const key = JSON.stringify(params);
  const keyRef = useRef(key);
  keyRef.current = key;

  const load = useCallback(
    async (reset: boolean, current: T[] = []) => {
      setLoading(true);
      setError(null);
      try {
        const page = await api.get<T[]>(method, {
          ...(JSON.parse(key) as Params),
          start: reset ? 0 : current.length,
          page_length: pageLength,
        });
        if (keyRef.current !== key) return;
        setRows(reset ? page : [...current, ...page]);
        setDone(page.length < pageLength);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setLoading(false);
      }
    },
    [method, key, pageLength],
  );

  useFocusEffect(
    useCallback(() => {
      load(true);
    }, [load]),
  );

  return {
    rows,
    loading,
    error,
    refresh: () => load(true),
    loadMore: () => {
      if (!loading && !done) load(false, rows);
    },
  };
}
