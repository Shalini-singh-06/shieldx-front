import { useCallback, useEffect, useRef, useState } from 'react';
import type { SecurityEvent } from '@/services/domain-types';
import { fetchLiveEvents, toDashboardEvent } from '@/services/api/events';
import { ApiError } from '@/services/api/client';

export interface LiveEventsState {
  events: SecurityEvent[];
  total: number;
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

const POLL_INTERVAL_MS = 10_000;

/**
 * Polls the tenant-scoped control API for the newest security events. Polling
 * keeps the dashboard close to real time without a websocket dependency; a
 * failed poll keeps the last successful page visible and surfaces the error.
 */
export function useLiveEvents(
  organizationId: string | undefined,
  enabled: boolean,
): LiveEventsState {
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(enabled && Boolean(organizationId));
  const [error, setError] = useState<string | null>(null);
  const [token, setToken] = useState(0);
  const controllerRef = useRef<AbortController | null>(null);

  const refresh = useCallback(() => setToken((value) => value + 1), []);

  useEffect(() => {
    if (!enabled || !organizationId) {
      setEvents([]);
      setTotal(0);
      setLoading(false);
      return;
    }

    let cancelled = false;

    const load = async (initial: boolean) => {
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;
      if (initial) {
        setLoading(true);
      }
      try {
        const page = await fetchLiveEvents(organizationId, { limit: 200 }, controller.signal);
        if (cancelled) return;
        setEvents(page.items.map(toDashboardEvent));
        setTotal(page.total);
        setError(null);
      } catch (failure) {
        if (cancelled || (failure instanceof DOMException && failure.name === 'AbortError')) {
          return;
        }
        setError(
          failure instanceof ApiError
            ? failure.message
            : 'Security events could not be loaded from the control API.',
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void load(true);
    const timer = window.setInterval(() => {
      void load(false);
    }, POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      controllerRef.current?.abort();
      window.clearInterval(timer);
    };
  }, [enabled, organizationId, token]);

  return { events, total, loading, error, refresh };
}
