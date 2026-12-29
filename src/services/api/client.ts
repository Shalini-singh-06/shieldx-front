import { env } from '@/env';

const BASE_URL = `${env.VITE_API_BASE_URL.replace(/\/$/, '')}/api`;

export interface ApiErrorBody {
  code?: string;
  message?: string;
  details?: unknown;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** True when the request never reached the control API. */
  get isNetworkError(): boolean {
    return this.status === 0;
  }
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const match = document.cookie
    .split(';')
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
}

export function readCsrfToken(): string | null {
  return readCookie(env.VITE_CSRF_COOKIE_NAME ?? 'shieldx_csrf');
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = {
    accept: 'application/json',
    'x-api-version': '1',
    ...options.headers,
  };
  if (options.body !== undefined) {
    headers['content-type'] = 'application/json';
  }
  if (method !== 'GET') {
    const csrf = readCsrfToken();
    if (csrf) {
      headers['x-csrf-token'] = csrf;
    }
  }

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      credentials: 'include',
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    throw new ApiError(
      'The control API is unreachable. Start it locally or use the local workspace.',
      0,
    );
  }

  const contentType = response.headers.get('content-type') ?? '';
  const payload: unknown = contentType.includes('application/json')
    ? await response.json().catch(() => null)
    : await response.text().catch(() => null);

  if (!response.ok) {
    // A 401 outside the auth endpoints means the session expired or was revoked
    // while the app was open. Tell the auth layer so the user is returned to the
    // sign-in page instead of seeing permanent "authentication required" errors.
    if (response.status === 401 && !path.startsWith('/auth/')) {
      window.dispatchEvent(new CustomEvent('shieldx:unauthorized'));
    }
    const body = (payload ?? {}) as ApiErrorBody & { error?: ApiErrorBody };
    // The control API nests failures as { error: { code, message, details } }.
    const error = body.error ?? body;
    throw new ApiError(
      error.message ?? `Request failed with status ${response.status}`,
      response.status,
      error.code,
      error.details,
    );
  }
  return payload as T;
}

/**
 * Downloads a binary response (CSV/PDF report export). Errors are still parsed
 * as JSON so callers see the same `ApiError` shape as JSON requests.
 */
export async function apiDownload(
  path: string,
  options: { signal?: AbortSignal } = {},
): Promise<{ blob: Blob; filename: string | null; headers: Record<string, string> }> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method: 'GET',
      headers: { accept: 'application/octet-stream', 'x-api-version': '1' },
      credentials: 'include',
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    throw new ApiError(
      'The control API is unreachable. Start it locally or use the local workspace.',
      0,
    );
  }

  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/auth/')) {
      window.dispatchEvent(new CustomEvent('shieldx:unauthorized'));
    }
    const payload = (await response.json().catch(() => null)) as
      | (ApiErrorBody & { error?: ApiErrorBody })
      | null;
    const body = payload ?? {};
    const error = body.error ?? body;
    throw new ApiError(
      error.message ?? `Request failed with status ${response.status}`,
      response.status,
      error.code,
      error.details,
    );
  }

  const disposition = response.headers.get('content-disposition') ?? '';
  const match = /filename="?([^";]+)"?/i.exec(disposition);
  return {
    blob: await response.blob(),
    filename: match?.[1] ?? null,
    headers: Object.fromEntries(response.headers.entries()),
  };
}

