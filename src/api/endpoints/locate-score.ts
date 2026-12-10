import { LOCATE_SCORE } from '@/config/locate-score';

import { ApiError } from '../errors';
import {
  locateScoreJobSchema,
  locateScoreReplySchema,
  type LocateScoreReport,
} from '../schemas/locate-score';

type Fetch = typeof fetch;

export interface LocateScoreOptions {
  signal?: AbortSignal;
  fetchImpl?: Fetch;
  /** Waits between polls; tests pass one that doesn't */
  sleep?: (ms: number) => Promise<void>;
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function call<T>(
  path: string,
  init: RequestInit,
  parse: (json: unknown) => T,
  fetchImpl: Fetch,
  signal?: AbortSignal,
): Promise<T> {
  const url = `${LOCATE_SCORE.baseUrl}${path}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LOCATE_SCORE.requestTimeoutMs);
  const abort = () => controller.abort();
  signal?.addEventListener('abort', abort);
  let response: Response;
  try {
    response = await fetchImpl(url, {
      ...init,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      signal: controller.signal,
    });
  } catch {
    const kind = signal?.aborted ? 'aborted' : controller.signal.aborted ? 'timeout' : 'network';
    throw new ApiError({ kind, path, message: `Locate Score: ${kind}` });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
  if (!response.ok) {
    throw new ApiError({
      kind: 'http',
      status: response.status,
      path,
      message: `Locate Score answered ${response.status}`,
    });
  }
  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw new ApiError({ kind: 'parse', path, message: 'Locate Score sent no JSON' });
  }
  try {
    return parse(json);
  } catch (error) {
    throw new ApiError({
      kind: 'validation',
      path,
      message: 'Locate Score answered in an unexpected shape',
      details: error,
    });
  }
}

/**
 * A Locate Score report, as the website gets it (NewLocateScore.jsx): POST the city and locality,
 * then poll the job until it's done, for up to LOCATE_SCORE.maxPolls × pollIntervalMs.
 * A POST to a separate scoring service (not the MPF API): it starts a report, it is no lead.
 */
export async function getLocateScore(
  city: string,
  locality: string,
  {
    signal,
    fetchImpl = (input, init) => fetch(input, init),
    sleep = wait,
  }: LocateScoreOptions = {},
): Promise<LocateScoreReport> {
  const job = await call(
    'api/input',
    { method: 'POST', body: JSON.stringify({ city, sector: locality }) },
    (json) => locateScoreJobSchema.parse(json),
    fetchImpl,
    signal,
  );

  for (let poll = 0; poll < LOCATE_SCORE.maxPolls; poll += 1) {
    const reply = await call(
      `api/reply/${encodeURIComponent(job.id)}`,
      { method: 'GET' },
      (json) => locateScoreReplySchema.parse(json),
      fetchImpl,
      signal,
    );
    if (reply.status === 'done' && reply.result) return reply.result;
    if (reply.status === 'done' || reply.status === 'error' || reply.error) {
      throw new ApiError({
        kind: 'not-found',
        path: 'api/reply',
        message: typeof reply.error === 'string' ? reply.error : 'No score for this locality',
      });
    }
    if (signal?.aborted) throw new ApiError({ kind: 'aborted', path: 'api/reply', message: '' });
    await sleep(LOCATE_SCORE.pollIntervalMs);
  }
  throw new ApiError({ kind: 'timeout', path: 'api/reply', message: 'Locate Score took too long' });
}
