import { AUTH } from '@/config/auth';
import { LEADS } from '@/config/leads';

import { MockBackend, type KeyValueStorage } from '../../mock-backend';
import { WriteBlockedError } from '../../write-guard';
import { ApiAuthService } from '../api';
import { createAuthService } from '../index';
import { MockAuthService } from '../mock';
import { AuthSessionManager, type SessionStorage } from '../session';
import { AuthError, type AuthService, type AuthSession, type AuthTokens } from '../types';

const PHONE = '9811022233';
const CODE = LEADS.mockOtpCode;

function memoryStorage(): KeyValueStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getString: (key) => data.get(key),
    set: (key, value) => void data.set(key, value),
    remove: (key) => void data.delete(key),
  };
}

function sessionStorage(initial: AuthSession | null = null) {
  const box = { value: initial, saves: 0, clears: 0 };
  const storage: SessionStorage = {
    load: () => Promise.resolve(box.value),
    save: (session) => {
      box.value = session;
      box.saves += 1;
      return Promise.resolve();
    },
    clear: () => {
      box.value = null;
      box.clears += 1;
      return Promise.resolve();
    },
  };
  return { box, storage };
}

function setup(appEnv: 'development' | 'staging' | 'production' = 'development') {
  const clock = { now: 1_800_000_000_000 };
  const kv = memoryStorage();
  const backend = new MockBackend(kv);
  const service = new MockAuthService({
    appEnv,
    backend,
    now: () => clock.now,
    sleep: () => Promise.resolve(),
  });
  return { clock, kv, backend, service };
}

async function login(service: AuthService, phone = PHONE) {
  await service.sendOtp(phone);
  return service.verifyOtp(phone, CODE);
}

describe('MockAuthService', () => {
  it('signs in with the test code, creating the account on first login', async () => {
    const { service } = setup();
    const first = await login(service);
    expect(first.isNewUser).toBe(true);
    expect(first.user).toMatchObject({ phone: PHONE, name: '', email: '' });
    expect(await service.getProfile(first.tokens.accessToken)).toEqual(first.user);
  });

  it('keeps the account across logout and a new MockBackend (app restart)', async () => {
    const { service, kv, clock } = setup();
    const first = await login(service);
    await service.updateProfile(first.tokens.accessToken, { name: 'Asha Rao', email: '' });
    await service.logout(first.tokens.refreshToken);
    clock.now += 60_000;
    const restarted = new MockAuthService({
      appEnv: 'staging',
      backend: new MockBackend(kv),
      now: () => clock.now,
      sleep: () => Promise.resolve(),
    });
    const again = await login(restarted);
    expect(again.isNewUser).toBe(false);
    expect(again.user.name).toBe('Asha Rao');
    // Tokens issued before the restart still work: they describe themselves
    expect((await restarted.getProfile(first.tokens.accessToken)).name).toBe('Asha Rao');
  });

  it('rejects an invalid number', async () => {
    const { service } = setup();
    await expect(service.sendOtp('12345')).rejects.toMatchObject({ kind: 'validation' });
  });

  it('wrong code, then too many attempts', async () => {
    const { service } = setup();
    await service.sendOtp(PHONE);
    for (let i = 0; i < LEADS.otpMaxAttempts; i += 1) {
      await expect(service.verifyOtp(PHONE, '0000')).rejects.toMatchObject({
        kind: 'invalid-code',
      });
    }
    await expect(service.verifyOtp(PHONE, CODE)).rejects.toMatchObject({
      kind: 'too-many-attempts',
    });
  });

  it('expired code and resend cooldown', async () => {
    const { service, clock } = setup();
    await service.sendOtp(PHONE);
    await expect(service.sendOtp(PHONE)).rejects.toMatchObject({
      kind: 'resend-too-soon',
      retryAfterSeconds: LEADS.otpResendSeconds,
    });
    clock.now += LEADS.otpTtlSeconds * 1000 + 1;
    await expect(service.verifyOtp(PHONE, CODE)).rejects.toMatchObject({ kind: 'expired-code' });
    await expect(service.sendOtp(PHONE)).resolves.toBeUndefined();
  });

  it('access tokens expire; refresh rotates the refresh token', async () => {
    const { service, clock } = setup();
    const { tokens } = await login(service);
    clock.now += AUTH.mockAccessTtlSeconds * 1000 + 1;
    await expect(service.getProfile(tokens.accessToken)).rejects.toMatchObject({
      kind: 'unauthorized',
    });
    const fresh = await service.refresh(tokens.refreshToken);
    expect(fresh.refreshToken).not.toBe(tokens.refreshToken);
    await expect(service.getProfile(fresh.accessToken)).resolves.toMatchObject({ phone: PHONE });
    // The old refresh token was rotated away
    await expect(service.refresh(tokens.refreshToken)).rejects.toMatchObject({
      kind: 'unauthorized',
    });
  });

  it('logout revokes the refresh token', async () => {
    const { service } = setup();
    const { tokens } = await login(service);
    await service.logout(tokens.refreshToken);
    await expect(service.refresh(tokens.refreshToken)).rejects.toMatchObject({
      kind: 'unauthorized',
    });
  });

  it('validates profile changes with the lead-form rules', async () => {
    const { service } = setup();
    const { tokens } = await login(service);
    await expect(
      service.updateProfile(tokens.accessToken, { name: 'A', email: '' }),
    ).rejects.toMatchObject({ kind: 'validation' });
    await expect(
      service.updateProfile(tokens.accessToken, { name: 'Asha Rao', email: 'nope' }),
    ).rejects.toMatchObject({ kind: 'validation' });
    await expect(
      service.updateProfile(tokens.accessToken, {
        name: ' Asha Rao ',
        email: 'asha.rao@gmail.com',
      }),
    ).resolves.toMatchObject({ name: 'Asha Rao', email: 'asha.rao@gmail.com' });
  });

  it('deletes the account only with a fresh code, and the tokens stop working', async () => {
    const { service, backend, clock } = setup();
    const { tokens } = await login(service);
    await expect(service.deleteAccount(tokens.accessToken, CODE)).rejects.toMatchObject({
      kind: 'expired-code',
    });
    clock.now += LEADS.otpResendSeconds * 1000;
    await service.sendOtp(PHONE);
    await expect(service.deleteAccount(tokens.accessToken, '0000')).rejects.toMatchObject({
      kind: 'invalid-code',
    });
    await service.deleteAccount(tokens.accessToken, CODE);
    expect(backend.account(PHONE)).toBeUndefined();
    await expect(service.getProfile(tokens.accessToken)).rejects.toMatchObject({
      kind: 'unauthorized',
    });
    await expect(service.refresh(tokens.refreshToken)).rejects.toMatchObject({
      kind: 'unauthorized',
    });
  });

  it('can never be used in a production build', async () => {
    const dev = setup();
    const { tokens } = await login(dev.service);
    const production = new MockAuthService({
      appEnv: 'production',
      backend: dev.backend,
      now: () => dev.clock.now,
      sleep: () => Promise.resolve(),
    });
    const refused = { kind: 'not-configured' };
    await expect(production.sendOtp(PHONE)).rejects.toMatchObject(refused);
    await expect(production.verifyOtp(PHONE, CODE)).rejects.toMatchObject(refused);
    await expect(production.refresh(tokens.refreshToken)).rejects.toMatchObject(refused);
    await expect(production.getProfile(tokens.accessToken)).rejects.toMatchObject(refused);
    await expect(
      production.updateProfile(tokens.accessToken, { name: 'Asha Rao', email: '' }),
    ).rejects.toMatchObject(refused);
    await expect(production.logout(tokens.refreshToken)).rejects.toMatchObject(refused);
    await expect(production.deleteAccount(tokens.accessToken, CODE)).rejects.toMatchObject(refused);
    expect(dev.backend.account(PHONE)).toBeDefined();
  });
});

describe('service selection and the API stub', () => {
  it('is chosen by config', () => {
    expect(createAuthService({ service: 'mock', apiBaseUrl: '' }, 'development').kind).toBe('mock');
    expect(createAuthService({ service: 'api', apiBaseUrl: 'https://x/' }, 'staging').kind).toBe(
      'api',
    );
    expect(AUTH.service).toBe('mock');
  });

  it('the API stub sends nothing: writes are blocked, reads are not configured', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch');
    const api = new ApiAuthService('https://apis.mypropertyfact.in/api/v1/app/');
    await expect(api.sendOtp(PHONE)).rejects.toBeInstanceOf(WriteBlockedError);
    await expect(api.verifyOtp(PHONE, '1234')).rejects.toBeInstanceOf(WriteBlockedError);
    await expect(api.refresh('r')).rejects.toBeInstanceOf(WriteBlockedError);
    await expect(api.updateProfile('a', { name: 'A B', email: '' })).rejects.toBeInstanceOf(
      WriteBlockedError,
    );
    await expect(api.logout('r')).rejects.toBeInstanceOf(WriteBlockedError);
    await expect(api.deleteAccount('a', '1234')).rejects.toBeInstanceOf(WriteBlockedError);
    await expect(api.getProfile('a')).rejects.toMatchObject({ kind: 'not-configured' });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});

describe('AuthSessionManager', () => {
  async function signedIn(options: { onSignedOut?: jest.Mock; onSignedIn?: jest.Mock } = {}) {
    const env = setup();
    const { box, storage } = sessionStorage();
    const manager = new AuthSessionManager({
      service: env.service,
      storage,
      now: () => env.clock.now,
      ...options,
    });
    await manager.restore();
    await manager.sendOtp(PHONE);
    await manager.signIn(PHONE, CODE);
    return { ...env, box, storage, manager };
  }

  it('starts loading, then signed out when nothing is stored', async () => {
    const { service } = setup();
    const { storage } = sessionStorage();
    const manager = new AuthSessionManager({ service, storage });
    expect(manager.state.status).toBe('loading');
    const seen: string[] = [];
    manager.subscribe((state) => seen.push(state.status));
    await manager.restore();
    expect(manager.state).toEqual({ status: 'signedOut', user: null });
    expect(seen).toEqual(['signedOut']);
  });

  it('signing in stores the session and reports the new user', async () => {
    const onSignedIn = jest.fn();
    const { box, manager } = await signedIn({ onSignedIn });
    expect(manager.state.status).toBe('signedIn');
    expect(box.value?.tokens.accessToken).toMatch(/^mock\.a\./);
    expect(onSignedIn).toHaveBeenCalledWith(expect.objectContaining({ phone: PHONE }), true);
  });

  it('restores a stored session without calling the server', async () => {
    const first = await signedIn();
    const refresh = jest.spyOn(first.service, 'refresh');
    const again = new AuthSessionManager({ service: first.service, storage: first.storage });
    await again.restore();
    expect(again.state).toMatchObject({ status: 'signedIn', user: { phone: PHONE } });
    expect(refresh).not.toHaveBeenCalled();
  });

  it('a wrong code leaves the user signed out and stores nothing', async () => {
    const { service } = setup();
    const { box, storage } = sessionStorage();
    const manager = new AuthSessionManager({ service, storage });
    await manager.restore();
    await manager.sendOtp(PHONE);
    await expect(manager.signIn(PHONE, '0000')).rejects.toMatchObject({ kind: 'invalid-code' });
    expect(manager.state.status).toBe('signedOut');
    expect(box.saves).toBe(0);
  });

  it('refreshes shortly before the access token expires and stores the new tokens', async () => {
    const { manager, clock, box, service } = await signedIn();
    const refresh = jest.spyOn(service, 'refresh');
    const before = box.value!.tokens;
    await manager.withAuth((token) => service.getProfile(token));
    expect(refresh).not.toHaveBeenCalled();
    clock.now = before.accessExpiresAt - (AUTH.refreshSkewSeconds - 1) * 1000;
    const user = await manager.withAuth((token) => service.getProfile(token));
    expect(user.phone).toBe(PHONE);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(box.value!.tokens.accessToken).not.toBe(before.accessToken);
    expect(box.value!.tokens.refreshToken).not.toBe(before.refreshToken);
  });

  it('refreshes and retries once when the server answers unauthorized', async () => {
    const { manager, service } = await signedIn();
    const refresh = jest.spyOn(service, 'refresh');
    const call = jest
      .fn<Promise<string>, [string]>()
      .mockRejectedValueOnce(new AuthError('unauthorized', 'expired'))
      .mockResolvedValueOnce('ok');
    await expect(manager.withAuth(call)).resolves.toBe('ok');
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(call).toHaveBeenCalledTimes(2);
    expect(call.mock.calls[1]![0]).not.toBe(call.mock.calls[0]![0]);
  });

  it('shares one refresh between calls made at the same time', async () => {
    const { manager, clock, service, box } = await signedIn();
    const refresh = jest.spyOn(service, 'refresh');
    clock.now = box.value!.tokens.accessExpiresAt + 1;
    const results = await Promise.all([
      manager.withAuth((token) => service.getProfile(token)),
      manager.withAuth((token) => service.getProfile(token)),
      manager.withAuth((token) => service.getProfile(token)),
    ]);
    expect(results).toHaveLength(3);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('a rejected refresh signs out, clears the tokens and reports "expired"', async () => {
    const onSignedOut = jest.fn();
    const { manager, clock, service, box } = await signedIn({ onSignedOut });
    // Another device logged out: the refresh token is revoked
    await service.logout(box.value!.tokens.refreshToken);
    clock.now = box.value!.tokens.accessExpiresAt + 1;
    await expect(manager.withAuth((token) => service.getProfile(token))).rejects.toMatchObject({
      kind: 'unauthorized',
    });
    expect(manager.state).toEqual({ status: 'signedOut', user: null });
    expect(box.value).toBeNull();
    expect(onSignedOut).toHaveBeenCalledWith('expired');
  });

  it('a network error during refresh keeps the session', async () => {
    const { manager, clock, service, box } = await signedIn();
    clock.now = box.value!.tokens.accessExpiresAt + 1;
    jest.spyOn(service, 'refresh').mockRejectedValueOnce(new AuthError('network', 'offline'));
    await expect(manager.withAuth((token) => service.getProfile(token))).rejects.toMatchObject({
      kind: 'network',
    });
    expect(manager.state.status).toBe('signedIn');
    expect(box.value).not.toBeNull();
    await expect(manager.withAuth((token) => service.getProfile(token))).resolves.toMatchObject({
      phone: PHONE,
    });
  });

  it('updating the profile updates the state and the stored session', async () => {
    const { manager, box } = await signedIn();
    await manager.updateProfile({ name: 'Asha Rao', email: 'asha.rao@gmail.com' });
    expect(manager.state.user).toMatchObject({ name: 'Asha Rao', email: 'asha.rao@gmail.com' });
    expect(box.value!.user.name).toBe('Asha Rao');
  });

  it('logout clears the device even when the server cannot be reached', async () => {
    const onSignedOut = jest.fn();
    const { manager, service, box } = await signedIn({ onSignedOut });
    jest.spyOn(service, 'logout').mockRejectedValueOnce(new AuthError('network', 'offline'));
    await manager.signOut();
    expect(manager.state.status).toBe('signedOut');
    expect(box.value).toBeNull();
    expect(box.clears).toBe(1);
    expect(onSignedOut).toHaveBeenCalledWith('logout');
    await expect(manager.withAuth(() => Promise.resolve(1))).rejects.toMatchObject({
      kind: 'unauthorized',
    });
  });

  it('deleting the account needs a valid code, then removes the session', async () => {
    const onSignedOut = jest.fn();
    const { manager, clock, backend, box } = await signedIn({ onSignedOut });
    clock.now += LEADS.otpResendSeconds * 1000;
    await manager.sendOtp(PHONE);
    await expect(manager.deleteAccount('0000')).rejects.toMatchObject({ kind: 'invalid-code' });
    expect(manager.state.status).toBe('signedIn');
    await manager.deleteAccount(CODE);
    expect(manager.state.status).toBe('signedOut');
    expect(box.value).toBeNull();
    expect(backend.account(PHONE)).toBeUndefined();
    expect(onSignedOut).toHaveBeenCalledWith('deleted');
  });

  it('a refresh that finishes after logout is discarded', async () => {
    const { manager, clock, service, box } = await signedIn();
    clock.now = box.value!.tokens.accessExpiresAt + 1;
    let release: (tokens: AuthTokens) => void = () => {};
    jest.spyOn(service, 'refresh').mockReturnValueOnce(
      new Promise<AuthTokens>((resolve) => {
        release = resolve;
      }),
    );
    const pending = manager.withAuth((token) => service.getProfile(token));
    await manager.signOut();
    release({ accessToken: 'late', refreshToken: 'late', accessExpiresAt: clock.now + 1000 });
    await expect(pending).rejects.toMatchObject({ kind: 'unauthorized' });
    expect(box.value).toBeNull();
    expect(manager.state.status).toBe('signedOut');
  });
});
