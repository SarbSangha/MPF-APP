import detail from '../../__fixtures__/public-property-detail.json';
import { EMPTY_LISTING, listingPayload, type ListingPhoto } from '../../domain/post-property';
import { ApiListingService } from '../api';
import { listingPhotoUrl, listingStatus, toMyListing } from '../types';
import { propertyListingSchema } from '../../schemas/property-listing';

// As staging and production run it: the write guard allows these URLs there
jest.mock('../../write-guard', () => ({ assertWriteAllowed: jest.fn() }));

const API = 'https://apis.mypropertyfact.in/api/v1/';
const reply = (status: number, body: unknown) =>
  Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) } as Response);
const photo = (uri: string): ListingPhoto => ({ uri, width: 1600, height: 1200, size: 1000 });

type Part = { fieldName: string; string?: string; uri?: string; headers: Record<string, string> };
const partsOf = (body: unknown) => (body as { getParts: () => Part[] }).getParts();

// The phone's multipart builder (Jest's global FormData is Node's)
const NodeFormData = globalThis.FormData;
beforeAll(() => {
  globalThis.FormData = jest.requireActual<{ default: typeof FormData }>(
    'react-native/Libraries/Network/FormData',
  ).default;
});
afterAll(() => {
  globalThis.FormData = NodeFormData;
});

let fetchMock: jest.Mock;
beforeEach(() => {
  fetchMock = jest.fn();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});

describe('the website’s user/property-listings, from the app', () => {
  const api = new ApiListingService(API);
  const payload = listingPayload({ ...EMPTY_LISTING, listingType: 'Residential' }, null);

  it('submit: POST multipart, property as application/json + each photo, Bearer token', async () => {
    fetchMock.mockReturnValueOnce(
      reply(201, { success: true, property: { ...detail.property, approvalStatus: 'PENDING' } }),
    );
    const saved = await api.save('tok', payload, [photo('file:///a.jpg'), photo('file:///b.jpg')], {
      submit: true,
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${API}user/property-listings`);
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer tok');
    const parts = partsOf(init.body);
    const property = parts.find((part) => part.fieldName === 'property')!;
    expect(property.headers['content-type']).toBe('application/json');
    expect(JSON.parse(property.string!)).toMatchObject({
      listingType: 'Residential',
      approvalStatus: 'PENDING',
      isUserSubmitted: true,
    });
    expect(parts.filter((part) => part.fieldName === 'images').map((part) => part.uri)).toEqual([
      'file:///a.jpg',
      'file:///b.jpg',
    ]);
    expect(saved).toMatchObject({ id: '177', status: 'PENDING', photoCount: 1 });
  });

  it('a draft PUTs to the listing with DRAFT and no photos', async () => {
    fetchMock.mockReturnValueOnce(
      reply(200, { success: true, property: { ...detail.property, approvalStatus: 'DRAFT' } }),
    );
    await api.save('tok', payload, [], { submit: false, id: '177' });
    const [url, init] = fetchMock.mock.calls[0];
    expect([url, init.method]).toEqual([`${API}user/property-listings/177`, 'PUT']);
    const parts = partsOf(init.body);
    expect(JSON.parse(parts[0]!.string!)).toMatchObject({
      approvalStatus: 'DRAFT',
      isUserSubmitted: false,
    });
    expect(parts).toHaveLength(1);
  });

  it('list (newest first), get and delete', async () => {
    const older = { ...detail.property, id: 1, updatedAt: '2026-01-01T00:00:00' };
    fetchMock
      .mockReturnValueOnce(reply(200, { success: true, properties: [older, detail.property] }))
      .mockReturnValueOnce(reply(200, { success: true, property: detail.property }))
      .mockReturnValueOnce(reply(200, { success: true }));
    expect((await api.list('tok')).map((listing) => listing.id)).toEqual(['177', '1']);
    expect((await api.get('tok', '177')).projectName).toBe('Ratan pearls');
    await api.remove('tok', '177');
    expect(fetchMock.mock.calls[2][0]).toBe(`${API}user/property-listings/177`);
    expect(fetchMock.mock.calls[2][1].method).toBe('DELETE');
  });

  it.each([
    [401, 'unauthorized'],
    [403, 'validation'],
    [404, 'validation'],
    [500, 'server'],
  ])('HTTP %s → %s', async (status, kind) => {
    fetchMock.mockReturnValueOnce(
      reply(status, { message: 'Failed to create property listing: x' }),
    );
    await expect(api.list('tok')).rejects.toMatchObject({ kind });
  });

  it('offline → network', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
    await expect(api.list('tok')).rejects.toMatchObject({ kind: 'network' });
  });
});

describe('helpers', () => {
  it('statuses, photo URLs and the My listings row', () => {
    expect(listingStatus('requires_changes')).toBe('REQUIRES_CHANGES');
    expect(listingStatus(null)).toBe('PENDING');
    expect(listingPhotoUrl('177', 'property-listings/177/1789723371256_0.jpeg')).toBe(
      'https://apis.mypropertyfact.in/api/v1/get/images/property-listings/177/1789723371256_0.jpeg',
    );
    expect(listingPhotoUrl('x', 'file:///a.jpg')).toBe('file:///a.jpg');
    const row = toMyListing(
      propertyListingSchema.parse({
        ...detail.property,
        approvalStatus: 'REJECTED',
        rejectionReason: ' Blurry photos ',
      }),
    );
    expect(row).toMatchObject({
      id: '177',
      title: '2 BHK Apartment in Noida Extenshion  Greater Noida',
      city: 'Greater Noida',
      totalPrice: 8900000,
      status: 'REJECTED',
      rejectionReason: 'Blurry photos',
    });
  });
});
