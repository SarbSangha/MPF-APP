import { MockAuthService } from '../../auth/mock';
import { MockBackend, type KeyValueStorage } from '../../mock-backend';
import { WriteBlockedError } from '../../write-guard';
import { ApiSavedService } from '../api';
import { createSavedService } from '../index';
import { LocalSavedService } from '../local';
import { MockSavedService } from '../mock';
import { mergeSaved, type SavedItem } from '../types';

const item = (slug: string, savedAt: number, name = slug): SavedItem => ({
  slug,
  name,
  image: null,
  locality: null,
  price: null,
  savedAt,
});

function setup(appEnv: 'development' | 'production' = 'development') {
  const data = new Map<string, string>();
  const kv: KeyValueStorage = {
    getString: (key) => data.get(key),
    set: (key, value) => void data.set(key, value),
    remove: (key) => void data.delete(key),
  };
  const backend = new MockBackend(kv);
  const auth = new MockAuthService({
    appEnv: 'development',
    backend,
    sleep: () => Promise.resolve(),
  });
  const saved = new MockSavedService({ appEnv, backend, auth });
  return { backend, auth, saved };
}

async function token(auth: MockAuthService, phone = '9811022233') {
  await auth.sendOtp(phone);
  return (await auth.verifyOtp(phone, '2468')).tokens.accessToken;
}

describe('mergeSaved', () => {
  it('is the union, one entry per project, newest first', () => {
    expect(
      mergeSaved([item('a', 10), item('b', 30)], [item('c', 20), item('b', 5)]).map((entry) => [
        entry.slug,
        entry.savedAt,
      ]),
    ).toEqual([
      ['b', 30],
      ['c', 20],
      ['a', 10],
    ]);
  });

  it('keeps the more recently saved copy of a project that is in both lists', () => {
    const merged = mergeSaved([item('a', 10, 'old name')], [item('a', 50, 'new name')]);
    expect(merged).toEqual([item('a', 50, 'new name')]);
  });

  it('handles empty lists', () => {
    expect(mergeSaved([], [])).toEqual([]);
    expect(mergeSaved([], [item('a', 1)])).toEqual([item('a', 1)]);
    expect(mergeSaved([item('a', 1)], [])).toEqual([item('a', 1)]);
  });
});

describe('MockSavedService', () => {
  it('merges guest saves into the account and returns the account list', async () => {
    const { auth, saved } = setup();
    const access = await token(auth);
    expect(await saved.merge(access, [item('a', 10)])).toEqual([item('a', 10)]);
    // Another phone signs in to the same account with a different guest save
    expect((await saved.merge(access, [item('b', 20)])).map((entry) => entry.slug)).toEqual([
      'b',
      'a',
    ]);
  });

  it('replace makes the account equal to the phone (removals included)', async () => {
    const { auth, saved } = setup();
    const access = await token(auth);
    await saved.merge(access, [item('a', 10), item('b', 20)]);
    await saved.replace(access, [item('b', 20)]);
    expect(await saved.merge(access, [])).toEqual([item('b', 20)]);
  });

  it('keeps each account separate', async () => {
    const { auth, saved } = setup();
    const first = await token(auth, '9811022233');
    const second = await token(auth, '9811044556');
    await saved.merge(first, [item('a', 10)]);
    expect(await saved.merge(second, [])).toEqual([]);
  });

  it('rejects a bad token', async () => {
    const { saved } = setup();
    await expect(saved.merge('nope', [])).rejects.toMatchObject({ kind: 'unauthorized' });
    await expect(saved.replace('nope', [])).rejects.toMatchObject({ kind: 'unauthorized' });
  });

  it('can never be used in a production build', async () => {
    const dev = setup();
    const access = await token(dev.auth);
    const production = new MockSavedService({
      appEnv: 'production',
      backend: dev.backend,
      auth: dev.auth,
    });
    await expect(production.merge(access, [item('a', 1)])).rejects.toMatchObject({
      kind: 'not-configured',
    });
    await expect(production.replace(access, [])).rejects.toMatchObject({
      kind: 'not-configured',
    });
  });
});

describe('other implementations', () => {
  it('local keeps everything on the phone', async () => {
    const local = new LocalSavedService();
    expect(await local.merge('t', [item('a', 1)])).toEqual([item('a', 1)]);
    await expect(local.replace('t', [])).resolves.toBeUndefined();
  });

  it('the API stub sends nothing', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch');
    const api = new ApiSavedService('https://apis.mypropertyfact.in/api/v1/app/');
    await expect(api.merge('t', [])).rejects.toBeInstanceOf(WriteBlockedError);
    await expect(api.replace('t', [])).rejects.toBeInstanceOf(WriteBlockedError);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it('is chosen by config', () => {
    expect(createSavedService({ savedSync: 'local', apiBaseUrl: '' }).kind).toBe('local');
    expect(createSavedService({ savedSync: 'mock', apiBaseUrl: '' }, 'development').kind).toBe(
      'mock',
    );
    expect(createSavedService({ savedSync: 'api', apiBaseUrl: 'https://x/' }).kind).toBe('api');
  });
});
