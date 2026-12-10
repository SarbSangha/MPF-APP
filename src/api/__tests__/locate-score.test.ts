import reply from '../__fixtures__/locate-score-reply.json';
import { getLocateScore } from '../endpoints/locate-score';
import { ApiError } from '../errors';
import { locateScoreReplySchema } from '../schemas/locate-score';

/** Answers POST api/input with a job, then each GET api/reply with the next reply in `replies` */
function server(replies: unknown[]) {
  const calls: { url: string; method: string; body?: string }[] = [];
  let next = 0;
  const fetchImpl = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, method: init?.method ?? 'GET', body: init?.body as string | undefined });
    const json = url.endsWith('api/input')
      ? { id: 'job-1', status: 'pending' }
      : (replies[Math.min(next++, replies.length - 1)] ?? {});
    return new Response(JSON.stringify(json), { status: 200 });
  });
  return { fetchImpl: fetchImpl as unknown as typeof fetch, calls };
}

const noWait = () => Promise.resolve();

describe('Locate Score report (fixture: live reply for Noida, Sector 150, 3 Dec 2026)', () => {
  it('the live reply matches the schema', () => {
    const parsed = locateScoreReplySchema.parse(reply);
    expect(parsed.result).toMatchObject({
      cityName: 'Noida',
      localityName: 'Sector 150',
      summary: { totalScore: 632, maxTotalScore: 1000, grade: 'D' },
    });
    expect(parsed.result?.categories.map((category) => category.code)).toEqual([
      'L',
      'O',
      'C',
      'A',
      'T',
      'E',
    ]);
  });

  it('posts city and locality as the website does, then polls until done', async () => {
    const { fetchImpl, calls } = server([{ status: 'pending' }, reply]);
    const report = await getLocateScore('Noida', 'Sector 150', { fetchImpl, sleep: noWait });
    expect(report.summary.totalScore).toBe(632);
    expect(calls[0]).toMatchObject({ method: 'POST' });
    expect(calls[0]!.url).toMatch(/onrender\.com\/api\/input$/);
    expect(JSON.parse(calls[0]!.body!)).toEqual({ city: 'Noida', sector: 'Sector 150' });
    expect(calls.slice(1).map((call) => call.url)).toEqual([
      expect.stringMatching(/api\/reply\/job-1$/),
      expect.stringMatching(/api\/reply\/job-1$/),
    ]);
  });

  it('an error from the service is a "no score" error, not a crash', async () => {
    const { fetchImpl } = server([{ status: 'done', result: null, error: 'Unknown locality' }]);
    await expect(
      getLocateScore('Noida', 'Nowhere', { fetchImpl, sleep: noWait }),
    ).rejects.toMatchObject({ kind: 'not-found', message: 'Unknown locality' });
  });

  it('gives up after the website’s 60 polls', async () => {
    const { fetchImpl, calls } = server([{ status: 'pending' }]);
    const error = await getLocateScore('Noida', 'Sector 150', { fetchImpl, sleep: noWait }).catch(
      (caught: unknown) => caught,
    );
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ kind: 'timeout' });
    expect(calls).toHaveLength(61);
  });

  it('no connection is a network error', async () => {
    const fetchImpl = jest.fn(() => Promise.reject(new TypeError('Network request failed')));
    await expect(
      getLocateScore('Noida', 'Sector 150', {
        fetchImpl: fetchImpl as unknown as typeof fetch,
        sleep: noWait,
      }),
    ).rejects.toMatchObject({ kind: 'network' });
  });
});
