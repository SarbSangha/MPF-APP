import { ApiPortalService } from '../api';

// As staging and production run it: the write guard allows these URLs there
jest.mock('../../write-guard', () => ({ assertWriteAllowed: jest.fn() }));

const API = 'https://apis.mypropertyfact.in/api/v1/';
const reply = (status: number, body: unknown) =>
  Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) } as Response);

let fetchMock: jest.Mock;
beforeEach(() => {
  fetchMock = jest.fn();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});
const api = new ApiPortalService(API);

describe('the website portal’s endpoints, from the app', () => {
  it('dashboard-stats: the live answer (4 Dec 2026), missing numbers as 0', async () => {
    fetchMock.mockReturnValueOnce(
      reply(200, {
        totalListings: 3,
        liveListings: 1,
        pendingListings: 1,
        draftListings: 1,
        rejectedListings: 0,
        enquiryCount: 2,
        addedThisMonth: 1,
        cityCount: 1,
        builderCount: 1,
        amenityCount: 4,
      }),
    );
    expect(await api.stats('tok')).toMatchObject({ totalListings: 3, propertyTypeCount: 0 });
    expect(fetchMock.mock.calls[0]).toEqual([
      `${API}user/dashboard-stats`,
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({ Authorization: 'Bearer tok' }),
      }),
    ]);
  });

  it('leads: a bare array; only leads on a property (the website’s rule); anything else = none', async () => {
    fetchMock
      .mockReturnValueOnce(
        reply(200, [
          { id: 1, name: 'Ravi', propertyId: 177, status: null },
          { id: 2, name: 'No property', propertyId: null },
        ]),
      )
      .mockReturnValueOnce(reply(200, { unexpected: true }));
    expect((await api.leads('tok')).map((lead) => [lead.id, lead.status])).toEqual([['1', 'New']]);
    expect(await api.leads('tok')).toEqual([]);
  });

  it('status change: PUT enquiry/update-status/{id} { status }', async () => {
    fetchMock.mockReturnValueOnce(reply(200, { success: true }));
    await api.setLeadStatus('tok', '42', 'Hot');
    const [url, init] = fetchMock.mock.calls[0];
    expect([url, init.method, JSON.parse(init.body)]).toEqual([
      `${API}enquiry/update-status/42`,
      'PUT',
      { status: 'Hot' },
    ]);
  });

  it('profile edit: PUT users/me with the website’s body (avatar sent back unchanged, no email)', async () => {
    const me = {
      id: 91,
      fullName: 'sarbjeet',
      email: 'a@b.in',
      phone: '9811000003',
      avatar: 'a.png',
    };
    fetchMock
      .mockReturnValueOnce(reply(200, me))
      .mockReturnValueOnce(reply(200, { ...me, fullName: 'Sarbjeet Singh', location: 'Noida' }));
    const updated = await api.updateProfile('tok', {
      fullName: ' Sarbjeet Singh ',
      phone: '9811000003',
      location: 'Noida',
      experience: '',
      bio: '',
    });
    const [url, init] = fetchMock.mock.calls[1];
    expect([url, init.method]).toEqual([`${API}users/me`, 'PUT']);
    expect(JSON.parse(init.body)).toEqual({
      fullName: 'Sarbjeet Singh',
      phone: '9811000003',
      location: 'Noida',
      bio: null,
      avatar: 'a.png',
      experience: null,
    });
    expect(updated).toMatchObject({ fullName: 'Sarbjeet Singh', location: 'Noida' });
  });

  it('401 → unauthorized; 500 → server', async () => {
    fetchMock.mockReturnValueOnce(reply(401, null)).mockReturnValueOnce(reply(500, null));
    await expect(api.stats('tok')).rejects.toMatchObject({ kind: 'unauthorized' });
    await expect(api.profile('tok')).rejects.toMatchObject({ kind: 'server' });
  });
});
