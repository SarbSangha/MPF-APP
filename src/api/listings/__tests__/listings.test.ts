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

describe('MockListingService (development: the website flow on the phone)', () => {
  it('submit stores a PENDING listing for that account only', async () => {
    const { auth, listings } = setup();
    const access = await token(auth);
    const created = await listings.save(access, payload, [photo('file:///a.jpg'), photo('b')], {
      submit: true,
    });
    expect(created).toMatchObject({
      title: '3 BHK Apartment in Sector 150 Noida',
      status: 'PENDING',
      photoCount: 2,
      cover: 'file:///a.jpg',
      totalPrice: 12500000,
    });
    expect(await listings.list(access)).toEqual([created]);
    expect(await listings.list(await token(auth, '9811055566'))).toEqual([]);
  });

  it('a draft needs nothing; saving it again updates it; submitting it adds photos and sends it', async () => {
    const { auth, listings, clock } = setup();
    const access = await token(auth);
    const draft = await listings.save(access, listingPayload(EMPTY_LISTING, null), [], {
      submit: false,
    });
    expect(draft).toMatchObject({ status: 'DRAFT', photoCount: 0 });
    clock.now += 60_000;
    const first = await listings.save(access, payload, [photo('file:///a')], {
      submit: false,
      id: draft.id,
    });
    expect(first).toMatchObject({ id: draft.id, status: 'DRAFT', photoCount: 1 });
    const sent = await listings.save(access, payload, [photo('file:///b')], {
      submit: true,
      id: draft.id,
    });
    // Saved photos stay, new ones are added (the website's PUT)
    expect(sent).toMatchObject({
      id: draft.id,
      status: 'PENDING',
      photoCount: 2,
      cover: 'file:///a',
    });
    expect(await listings.list(access)).toHaveLength(1);
  });

  it('get returns every field (to edit); remove deletes it', async () => {
    const { auth, listings } = setup();
    const access = await token(auth);
    const created = await listings.save(access, payload, [photo('a')], { submit: true });
    const listing = await listings.get(access, created.id);
    expect(listing).toMatchObject({ projectName: 'ACE Golfshire', bedrooms: 3, city: 'Noida' });
    await listings.remove(access, created.id);
    expect(await listings.list(access)).toEqual([]);
    await expect(listings.get(access, created.id)).rejects.toMatchObject({ kind: 'validation' });
  });

  it('submitting checks photos and the required details; drafts don’t', async () => {
    const { auth, listings } = setup();
    const access = await token(auth);
    const validation = { kind: 'validation' };
    await expect(listings.save(access, payload, [], { submit: true })).rejects.toMatchObject(
      validation,
    );
    await expect(
      listings.save(access, payload, [photo('big', MAX_PHOTO_BYTES + 1)], { submit: false }),
    ).rejects.toMatchObject(validation);
    await expect(
      listings.save(access, { ...payload, contactPhone: null }, [photo('a')], { submit: true }),
    ).rejects.toMatchObject(validation);
    await expect(
      listings.save(access, { ...payload, contactPhone: null }, [], { submit: false }),
    ).resolves.toMatchObject({ status: 'DRAFT' });
  });

  it('can simulate a server error and no connection without storing anything', async () => {
    const { auth, listings } = setup();
    const access = await token(auth);
    listings.nextOutcome = 'server-error';
    await expect(
      listings.save(access, payload, [photo('a')], { submit: true }),
    ).rejects.toMatchObject({
      kind: 'server',
    });
    listings.nextOutcome = 'offline';
    await expect(
      listings.save(access, payload, [photo('a')], { submit: true }),
    ).rejects.toMatchObject({
      kind: 'network',
    });
    expect(await listings.list(access)).toEqual([]);
  });

  it('needs a valid session, and can never be used in a production build', async () => {
    const { listings } = setup();
    await expect(
      listings.save('nope', payload, [photo('a')], { submit: true }),
    ).rejects.toMatchObject({
      kind: 'unauthorized',
    });
    const production = setup('production');
    const access = await token(production.auth);
    await expect(
      production.listings.save(access, payload, [photo('a')], { submit: true }),
    ).rejects.toMatchObject({ kind: 'not-configured' });
  });
});

describe('ApiListingService', () => {
  it('is chosen by config; a development build never writes', async () => {
    expect(
      createListingService({ listings: 'api', apiBaseUrl: 'https://x/' }, 'staging').kind,
    ).toBe('api');
    const fetchSpy = jest.spyOn(globalThis, 'fetch');
    const api = new ApiListingService('https://apis.mypropertyfact.in/api/v1/');
    await expect(api.save('t', payload, [photo('a')], { submit: true })).rejects.toBeInstanceOf(
      WriteBlockedError,
    );
    await expect(api.remove('t', '42')).rejects.toBeInstanceOf(WriteBlockedError);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
