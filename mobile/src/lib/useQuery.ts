import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

/**
 * Chargement + rafraîchissement. `interval` (ms) active le polling tant que l'écran est focalisé.
 * ponytail: polling 5 s au lieu de websockets ; passer à SSE/socket si la charge augmente.
 */
export function useQuery<T>(fetcher: () => Promise<T>, deps: unknown[] = [], opts: { interval?: number; enabled?: boolean } = {}) {
  const { interval, enabled = true } = opts;
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [refreshing, setRefreshing] = useState(false);
  const fetchRef = useRef(fetcher);
  fetchRef.current = fetcher;
  const alive = useRef(true);

  const load = useCallback(async (mode: 'initial' | 'refresh' | 'silent' = 'silent') => {
    if (mode === 'initial') setLoading(true);
    if (mode === 'refresh') setRefreshing(true);
    try {
      const d = await fetchRef.current();
      if (alive.current) { setData(d); setError(null); }
    } catch (e) {
      if (alive.current && mode !== 'silent') setError(e instanceof Error ? e.message : 'Erreur');
    } finally {
      if (alive.current) { setLoading(false); setRefreshing(false); }
    }
  }, []);

  useEffect(() => {
    alive.current = true;
    if (enabled) load('initial');
    return () => { alive.current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...deps]);

  useFocusEffect(useCallback(() => {
    if (!enabled || !interval) return;
    const id = setInterval(() => load('silent'), interval);
    return () => clearInterval(id);
  }, [enabled, interval, load]));

  return {
    data,
    setData,
    error,
    loading,
    refreshing,
    /** Pull-to-refresh. */
    refresh: () => load('refresh'),
    /** Recharge sans indicateur (après une mutation). */
    reload: () => load('silent'),
  };
}
