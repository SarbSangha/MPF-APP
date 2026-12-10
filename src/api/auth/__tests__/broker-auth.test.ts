import { ApiAuthService, authErrorFrom, jwtExpiry, lifetimeEnd, toAuthUser } from '../api';

// The real service, as staging and production run it: the write guard allows these URLs there
jest.mock('../../write-guard', () => ({ assertWriteAllowed: jest.fn() }));

const API = 'https://apis.mypropertyfact.in/api/v1/';
const WEB = 'https://mypropertyfact.in';
const PHONE = '9811022233';

/** A JWT whose payload expires at `exp` (seconds) */
const jwt = (exp: number) =>
  `h.${globalThis.btoa(JSON.stringify({ sub: '12', exp })).replace(/=+$/, '')}.s`;

const reply = (status: number, body: unknown) =>
  Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) } as Response);

let fetchMock: jest.Mock;
beforeEach(() => {
  fetchMock = jest.fn();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});

const api = () => new ApiAuthService(API, WEB, () => 1_000_000);

describe('owner / broker sign-in through the website (BrokerLoginModal)', () => {
  it('send-otp posts the 10-digit number to the website route', async () => {
    fetchMock.mockReturnValueOnce(reply(200, { success: true, expiresIn: 300 }));
    await api().sendOtp('+91 98110 22233');
    expect(fetchMock).toHaveBeenCalledWith(
      `${WEB}/api/broker/send-otp`,
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ phone: PHONE }) }),
    );
  });

  it('login: token where the website reads it, expiry from the JWT, the user and persona', async () => {
    const token = jwt(2_000);
    fetchMock.mockReturnValueOnce(
      reply(200, {
        accessToken: token,
        refreshToken: 'r1',
        user: {
          id: 12,
          fullName: 'Asha Rao',
          email: 'asha@gmail.com',
          phone: PHONE,
          userType: 'OWNER',
        },
      }),
    );
    const session = await api().verifyOtp(PHONE, ' 1234 ');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ phone: PHONE, otp: '1234' });
    expect(fetchMock.mock.calls[0][0]).toBe(`${WEB}/api/broker/login-otp`);
    expect(session).toEqual({
      user: {
        id: '12',
        phone: PHONE,
        name: 'Asha Rao',
        email: 'asha@gmail.com',
        userType: 'OWNER',
      },
      tokens: { accessToken: token, refreshToken: 'r1', accessExpiresAt: 2_000_000 },
      isNewUser: false,
    });
  });

  it('login with no account: "account-not-found" (website: 404 / error account_not_found)', async () => {
    fetchMock.mockReturnValueOnce(reply(404, { success: false, error: 'account_not_found' }));
    await expect(api().verifyOtp(PHONE, '1234')).rejects.toMatchObject({
      kind: 'account-not-found',
    });
  });

  it('sign-up sends the website body; the profile comes from users/me when the answer has none', async () => {
    fetchMock
      .mockReturnValueOnce(reply(200, { data: { token: 'opaque-token' } }))
      .mockReturnValueOnce(
        reply(200, { id: 7, fullName: 'Ravi Kumar', email: 'ravi@gmail.com', phone: PHONE }),
      );
    const session = await api().register(PHONE, '4321', {
      fullName: ' Ravi Kumar ',
      email: 'Ravi@Gmail.com',
      userType: 'BROKER',
    });
    expect(fetchMock.mock.calls[0][0]).toBe(`${WEB}/api/broker/verify-otp`);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      phone: PHONE,
      otp: '4321',
      fullName: 'Ravi Kumar',
      email: 'ravi@gmail.com',
      userType: 'BROKER',
    });
    expect(fetchMock.mock.calls[1]).toEqual([
      `${API}users/me`,
      { headers: { Authorization: 'Bearer opaque-token', Accept: 'application/json' } },
    ]);
    expect(session.user).toMatchObject({ id: '7', name: 'Ravi Kumar', userType: 'BROKER' });
    expect(session.isNewUser).toBe(true);
    // No expiry in an opaque token: the website's 7-day cookie lifetime
    expect(session.tokens.accessExpiresAt).toBe(1_000_000 + 7 * 24 * 60 * 60 * 1000);
  });

  it('the live answer (4 Dec 2026): token + expiresIn in ms; a plain USER has no persona', async () => {
    fetchMock.mockReturnValueOnce(
      reply(200, {
        expiresIn: 86400000,
        status: 'existing',
        token: 'opaque',
        refreshToken: 'r',
        user: { id: 91, fullName: 'sarbjeet', phone: PHONE, userType: 'USER', email: 'a@b.in' },
      }),
    );
    const session = await api().verifyOtp(PHONE, '1234');
    expect(session.tokens.accessExpiresAt).toBe(1_000_000 + 86400000);
    expect(session.user).toEqual({
      id: '91',
      phone: PHONE,
      name: 'sarbjeet',
      email: 'a@b.in',
      userType: null,
    });
    expect(lifetimeEnd(3600, 0)).toBe(3_600_000);
    expect(lifetimeEnd(null, 0)).toBeNull();
  });

  it('a 2xx answer without a token is not a sign-in', async () => {
    fetchMock.mockReturnValueOnce(reply(200, { success: true }));
    await expect(api().verifyOtp(PHONE, '1234')).rejects.toMatchObject({ kind: 'server' });
  });

  it('offline: "network"; expired token on users/me: "unauthorized"', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
    await expect(api().sendOtp(PHONE)).rejects.toMatchObject({ kind: 'network' });
    fetchMock.mockReturnValueOnce(reply(401, null));
    await expect(api().getProfile('t')).rejects.toMatchObject({ kind: 'unauthorized' });
  });

  it('no refresh, profile edit or deletion from the app (sign in again / website / support)', async () => {
    await expect(api().refresh('r')).rejects.toMatchObject({ kind: 'unauthorized' });
    await expect(api().updateProfile('t', { name: 'A B', email: '' })).rejects.toMatchObject({
      kind: 'not-configured',
    });
    await expect(api().deleteAccount('t', '1234')).rejects.toMatchObject({
      kind: 'not-configured',
    });
    await expect(api().logout('r')).resolves.toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('helpers', () => {
  it.each([
    [400, { message: 'Invalid OTP' }, 'invalid-code'],
    [400, { message: 'OTP expired. Please request a new one' }, 'expired-code'],
    [400, { message: 'Too many attempts' }, 'too-many-attempts'],
    [429, { message: 'Please wait 30s' }, 'resend-too-soon'],
    [400, { message: 'Please enter a valid name' }, 'validation'],
    [503, { message: 'temporarily unavailable' }, 'server'],
    [500, null, 'server'],
  ])('%s %j → %s', (status, body, kind) => {
    expect(authErrorFrom(status, body).kind).toBe(kind);
  });

  it('reads the resend wait', () => {
    expect(authErrorFrom(429, { message: 'Please wait 30s' }).retryAfterSeconds).toBe(30);
  });

  it('jwtExpiry and toAuthUser', () => {
    expect(jwtExpiry(jwt(5))).toBe(5000);
    expect(jwtExpiry('not-a-jwt')).toBeNull();
    expect(
      toAuthUser({ name: 'A', mobile: '+919811022233', userType: 'property_owner' }, ''),
    ).toEqual({
      id: '',
      phone: PHONE,
      name: 'A',
      email: '',
      userType: 'OWNER',
    });
  });
});
