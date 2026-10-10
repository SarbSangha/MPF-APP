import { z } from 'zod';

import { ApiError } from '../errors';
import { buildUrl, createHttpClient, type HttpClientOptions } from '../http';

const BASE = 'https://api.test/api/v1/';
const itemSchema = z.object({ id: z.number(), name: z.string() });

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

function client(fetchImpl: jest.Mock, overrides: Partial<HttpClientOptions> = {}) {
  return createHttpClient({
    baseUrl: BASE,
    fetchImpl: fetchImpl as unknown as typeof fetch,
    sleep: () => Promise.resolve(),
    ...overrides,
  });
}

describe('buildUrl', () => {
  it('joins base and path and drops empty params', () => {
    expect(buildUrl(BASE, '/projects', { page: 1, city: 'noida', q: '', budget: undefined })).toBe(
      'https://api.test/api/v1/projects?page=1&city=noida',
    );
  });

  it('encodes values such as budget labels', () => {
    expect(buildUrl(BASE, 'x', { budget: 'Up to 1Cr*', bhkType: '3 BHK' })).toBe(
      'https://api.test/api/v1/x?budget=Up%20to%201Cr*&bhkType=3%20BHK',
    );
  });
});

describe('createHttpClient.get', () => {
  it('returns schema-validated data', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(jsonResponse({ id: 1, name: 'ACE', extra: 1 }));
    const data = await client(fetchImpl).get('item', { schema: itemSchema });
    expect(data).toEqual({ id: 1, name: 'ACE' });
    expect(fetchImpl).toHaveBeenCalledWith(
      `${BASE}item`,
      expect.objectContaining({ method: 'GET', headers: { Accept: 'application/json' } }),
    );
  });

  it('adds the bearer token when one is stored', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(jsonResponse({ id: 1, name: 'a' }));
    await client(fetchImpl, { getAuthToken: async () => 'tok' }).get('item', {
      schema: itemSchema,
    });
    expect(fetchImpl.mock.calls[0][1].headers).toEqual({
      Accept: 'application/json',
      Authorization: 'Bearer tok',
    });
  });

  it('retries server errors with backoff, then succeeds', async () => {
    const sleep = jest.fn().mockResolvedValue(undefined);
    const fetchImpl = jest
      .fn()
      .mockResolvedValueOnce(jsonResponse({}, 503))
      .mockResolvedValueOnce(jsonResponse({}, 500))
      .mockResolvedValueOnce(jsonResponse({ id: 2, name: 'b' }));
    const data = await client(fetchImpl, { sleep, retryBaseDelayMs: 100 }).get('item', {
      schema: itemSchema,
    });
    expect(data.id).toBe(2);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    // Exponential: second wait starts from double the first
    expect(sleep.mock.calls[0][0]).toBeGreaterThanOrEqual(100);
    expect(sleep.mock.calls[1][0]).toBeGreaterThanOrEqual(200);
  });

  it('gives up after the retry budget', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(jsonResponse({}, 502));
    await expect(
      client(fetchImpl, { retries: 2 }).get('item', { schema: itemSchema }),
    ).rejects.toMatchObject({
      kind: 'http',
      status: 502,
    });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it('does not retry client errors', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(jsonResponse({}, 400));
    await expect(client(fetchImpl).get('item', { schema: itemSchema })).rejects.toMatchObject({
      kind: 'http',
      status: 400,
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('normalises network failures', async () => {
    const fetchImpl = jest.fn().mockRejectedValue(new TypeError('Network request failed'));
    const error = await client(fetchImpl, { retries: 0 })
      .get('item', { schema: itemSchema })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ kind: 'network', path: 'item' });
  });

  it('times out slow requests', async () => {
    const fetchImpl = jest.fn(
      (_url: string, init: RequestInit) =>
        new Promise((_, reject) => {
          init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    await expect(
      client(fetchImpl as unknown as jest.Mock, { timeoutMs: 10, retries: 0 }).get('item', {
        schema: itemSchema,
      }),
    ).rejects.toMatchObject({ kind: 'timeout' });
  });

  it('reports invalid JSON as a parse error', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(new Response('<html>', { status: 200 }));
    await expect(client(fetchImpl).get('item', { schema: itemSchema })).rejects.toMatchObject({
      kind: 'parse',
    });
  });

  it('reports schema mismatches as validation errors with details', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(jsonResponse({ id: 'one' }));
    const error = await client(fetchImpl)
      .get('item', { schema: itemSchema })
      .catch((e: unknown) => e);
    expect(error).toMatchObject({ kind: 'validation' });
    expect((error as ApiError).details).toBeDefined();
  });
});
