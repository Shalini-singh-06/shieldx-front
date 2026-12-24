import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '@/services/api/client';

export interface ApiResourceState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

/**
 * Loads a tenant-scoped resource from the control API. The cache key encodes
 * every input that changes the response; when it is null the request is
 * skipped (for example while the signed-in organization is still resolving).
 * A failed request keeps the last successful value and surfaces the message.
 */
export function useApiResource<T>(
  key: string | null,
  loader: (signal: AbortSignal) => Promise<T>,
): ApiResourceState<T> {
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(key !== null);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  const refresh = useCallback(() => setNonce((value) => value + 1), []);

  useEffect(() => {
    if (key === null) {
      setData(null);
      setLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    let cancelled = false;
    setLoading(true);

    loaderRef
      .current(controller.signal)
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setError(null);
      })
      .catch((failure: unknown) => {
        if (cancelled) return;
        if (failure instanceof DOMException && failure.name === 'AbortError') return;
        setError(
          failure instanceof ApiError
            ? failure.message
            : 'The control API request failed. Try again.',
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [key, nonce]);

  return { data, loading, error, refresh };
}

export function messageFromError(failure: unknown): string {
  return failure instanceof ApiError
    ? failure.message
    : 'The control API request failed. Try again.';
}
