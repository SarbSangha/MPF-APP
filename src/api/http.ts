import type { z } from 'zod';

import { ApiError } from './errors';

type QueryValue = string | number | boolean | null | undefined;

export interface HttpClientOptions {
  /** Absolute base URL ending in "/" */
  baseUrl: string;
  timeoutMs?: number;
  /** Extra attempts after the first, for retryable failures on GET only */
  retries?: number;
  /** Base delay for exponential backoff (doubles each attempt, plus jitter) */
  retryBaseDelayMs?: number;
  getAuthToken?: () => Promise<string | null>;
  fetchImpl?: typeof fetch;
  log?: (message: string) => void;
  sleep?: (ms: number) => Promise<void>;
}

export interface GetOptions<S extends z.ZodType> {
  schema: S;
  params?: Record<string, QueryValue>;
  signal?: AbortSignal;
}

export interface HttpClient {
  get<S extends z.ZodType>(path: string, options: GetOptions<S>): Promise<z.output<S>>;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// Built by hand: React Native's URL polyfill does not fully implement searchParams.
export function buildUrl(baseUrl: string, path: string, params?: Record<string, QueryValue>) {
  const query = Object.entries(params ?? {})
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&');
  const url = baseUrl + path.replace(/^\//, '');
  return query ? `${url}${url.includes('?') ? '&' : '?'}${query}` : url;
}

export function createHttpClient(options: HttpClientOptions): HttpClient {
  const {
    baseUrl,
    timeoutMs = 15_000,
    retries = 2,
    retryBaseDelayMs = 400,
    getAuthToken,
    // Looked up per request so the write guard (installed at start-up) always applies
    fetchImpl = (input, init) => fetch(input, init),
    log,
    sleep = defaultSleep,
  } = options;

  async function attempt(url: string, path: string, signal?: AbortSignal): Promise<unknown> {
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);
    const onCallerAbort = () => controller.abort();
    signal?.addEventListener('abort', onCallerAbort);

    const headers: Record<string, string> = { Accept: 'application/json' };
    const token = await getAuthToken?.();
    if (token) headers.Authorization = `Bearer ${token}`;

    const startedAt = Date.now();
    let response: Response;
    try {
      response = await fetchImpl(url, { method: 'GET', headers, signal: controller.signal });
    } catch (cause) {
      if (timedOut) {
        throw new ApiError({ kind: 'timeout', path, message: `GET ${path} timed out` });
      }
      if (signal?.aborted) {
        throw new ApiError({ kind: 'aborted', path, message: `GET ${path} was cancelled` });
      }
      throw new ApiError({
        kind: 'network',
        path,
        message: `GET ${path} failed: no connection`,
        details: cause,
      });
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onCallerAbort);
    }

    log?.(`GET ${path} → ${response.status} (${Date.now() - startedAt} ms)`);

    if (!response.ok) {
      throw new ApiError({
        kind: 'http',
        status: response.status,
        path,
        message: `GET ${path} failed with ${response.status}`,
      });
    }

    const text = await response.text();
    try {
      return JSON.parse(text) as unknown;
    } catch {
      throw new ApiError({ kind: 'parse', path, message: `GET ${path} returned invalid JSON` });
    }
  }

  return {
    async get(path, { schema, params, signal }) {
      const url = buildUrl(baseUrl, path, params);

      let json: unknown;
      for (let attemptIndex = 0; ; attemptIndex++) {
        try {
          json = await attempt(url, path, signal);
          break;
        } catch (error) {
          const canRetry = error instanceof ApiError && error.isRetryable && attemptIndex < retries;
          if (!canRetry) throw error;
          const backoff = retryBaseDelayMs * 2 ** attemptIndex;
          const jitter = Math.random() * retryBaseDelayMs;
          log?.(`GET ${path} retry ${attemptIndex + 1}/${retries} in ${Math.round(backoff)} ms`);
          await sleep(backoff + jitter);
        }
      }

      const result = schema.safeParse(json);
      if (!result.success) {
        throw new ApiError({
          kind: 'validation',
          path,
          message: `GET ${path} returned an unexpected shape`,
          details: result.error.issues,
        });
      }
      return result.data;
    },
  };
}
