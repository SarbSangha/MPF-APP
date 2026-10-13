import { MockAuthService } from '../../auth/mock';
import {
  EMPTY_LISTING,
  listingPayload,
  MAX_PHOTO_BYTES,
  type ListingForm,
  type ListingPhoto,
} from '../../domain/post-property';
import { MockBackend, type KeyValueStorage } from '../../mock-backend';
import { WriteBlockedError } from '../../write-guard';
import { ApiListingService } from '../api';
import { createListingService } from '../index';
import { MockListingService } from '../mock';

const photo = (uri: string, size: number | null = null): ListingPhoto => ({
  uri,
  width: 1600,
  height: 1200,
  size,
});

const form: ListingForm = {
  ...EMPTY_LISTING,
  listingType: 'Residential',
  subType: 'Apartment',
  status: 'Ready to Move',
  projectName: 'ACE Golfshire',
  locality: 'Sector 150',
  city: 'Noida',
  bedrooms: '3',
  totalPrice: '12500000',
  contactPhone: '9811022233',
};
const payload = listingPayload(form, null);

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
  const clock = { now: 1_800_000_000_000 };
  const listings = new MockListingService({
    appEnv,
    backend,
    auth,
    now: () => clock.now,
    sleep: () => Promise.resolve(),
  });
  return { backend, auth, listings, clock };
}

async function token(auth: MockAuthService, phone = '9811022233') {
  await auth.sendOtp(phone);
  return (await auth.verifyOtp(phone, '2468')).tokens.accessToken;
}

describe('MockListingService', () => {
  it('stores a submitted listing as PENDING and lists it for that account only', async () => {
    const { auth, listings } = setup();
    const access = await token(auth);
    const created = await listings.submit(access, payload, [photo('file:///a.jpg'), photo('b')]);
    expect(created).toMatchObject({
      title: '3 BHK Apartment in Sector 150 Noida',
      status: 'PENDING',
      cover: 'file:///a.jpg',
      photoCount: 2,
      totalPrice: 12500000,
      city: 'Noida',
    });
    expect(await listings.list(access)).toEqual([created]);
    const other = await token(auth, '9811044556');
    expect(await listings.list(other)).toEqual([]);
  });

  it('newest first', async () => {
    const { auth, listings, clock } = setup();
    const access = await token(auth);
    const first = await listings.submit(access, payload, [photo('a')]);
    clock.now += 1000;
    const second = await listings.submit(access, payload, [photo('b')]);
    expect((await listings.list(access)).map((item) => item.id)).toEqual([second.id, first.id]);
  });

  it('rejects no photos, too many photos, an oversized photo and missing details', async () => {
    const { auth, listings } = setup();
    const access = await token(auth);
    const validation = { kind: 'validation' };
    await expect(listings.submit(access, payload, [])).rejects.toMatchObject(validation);
    await expect(
      listings.submit(
        access,
        payload,
        Array.from({ length: 16 }, (_, i) => photo(`p${i}`)),
      ),
    ).rejects.toMatchObject(validation);
    await expect(
      listings.submit(access, payload, [photo('big', MAX_PHOTO_BYTES + 1)]),
    ).rejects.toMatchObject(validation);
    await expect(
      listings.submit(access, { ...payload, contactPhone: null }, [photo('a')]),
    ).rejects.toMatchObject(validation);
    expect(await listings.list(access)).toEqual([]);
  });

  it('can simulate a server error and no connection without storing anything', async () => {
    const { auth, listings } = setup();
    const access = await token(auth);
    listings.nextOutcome = 'server-error';
    await expect(listings.submit(access, payload, [photo('a')])).rejects.toMatchObject({
      kind: 'server',
    });
    listings.nextOutcome = 'offline';
    await expect(listings.submit(access, payload, [photo('a')])).rejects.toMatchObject({
      kind: 'network',
    });
    expect(await listings.list(access)).toEqual([]);
    await expect(listings.submit(access, payload, [photo('a')])).resolves.toBeDefined();
  });

  it('needs a valid session', async () => {
    const { listings } = setup();
    await expect(listings.list('nope')).rejects.toMatchObject({ kind: 'unauthorized' });
    await expect(listings.submit('nope', payload, [photo('a')])).rejects.toMatchObject({
      kind: 'unauthorized',
    });
  });

  it('can never be used in a production build', async () => {
    const dev = setup();
    const access = await token(dev.auth);
    const production = new MockListingService({
      appEnv: 'production',
      backend: dev.backend,
      auth: dev.auth,
      sleep: () => Promise.resolve(),
    });
    await expect(production.submit(access, payload, [photo('a')])).rejects.toMatchObject({
      kind: 'not-configured',
    });
    await expect(production.list(access)).rejects.toMatchObject({ kind: 'not-configured' });
  });
});

describe('the API stub', () => {
  it('sends nothing', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch');
    const api = new ApiListingService('https://apis.mypropertyfact.in/api/v1/');
    await expect(api.submit('t', payload, [photo('a')])).rejects.toBeInstanceOf(WriteBlockedError);
    await expect(api.list('t')).rejects.toMatchObject({ kind: 'not-configured' });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it('is chosen by config', () => {
    expect(createListingService({ listings: 'mock', apiBaseUrl: '' }, 'development').kind).toBe(
      'mock',
    );
    expect(createListingService({ listings: 'api', apiBaseUrl: 'https://x/' }).kind).toBe('api');
  });
});
