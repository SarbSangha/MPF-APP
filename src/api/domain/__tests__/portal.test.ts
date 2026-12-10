import { ownerLeadSchema, ownerProfileSchema } from '../../portal/types';
import {
  greetingKey,
  inLeadGroup,
  leadGroupCounts,
  newestLeads,
  portalDisplayName,
  portalInitials,
  portalPersona,
  profileCompletion,
  recentActivity,
  searchLeads,
  timeAgo,
} from '../portal';

const lead = (patch: Record<string, unknown>) =>
  ownerLeadSchema.parse({ id: 1, name: 'Ravi', propertyId: 177, ...patch });

describe('the owner / broker portal’s rules (the website’s)', () => {
  it('persona: OWNER is "Property Owner"; anything else, even no role, is "Broker / Agent"', () => {
    expect(portalPersona('OWNER')).toBe('OWNER');
    expect(portalPersona('owner')).toBe('OWNER');
    expect(portalPersona('BROKER')).toBe('BROKER');
    expect(portalPersona('USER')).toBe('BROKER');
    expect(portalPersona(null)).toBe('BROKER');
  });

  it('greeting, name and initials', () => {
    expect([greetingKey(9), greetingKey(13), greetingKey(19)]).toEqual([
      'morning',
      'afternoon',
      'evening',
    ]);
    expect(portalDisplayName({ name: ' sarbjeet ', email: 'x@y.in' })).toBe('sarbjeet');
    expect(portalDisplayName({ name: '', email: 'asha.rao@gmail.com' })).toBe('asha.rao');
    expect(portalInitials('Asha Rao Kumar')).toBe('AR');
  });

  it('profile completion counts the seven fields (the /logo.webp avatar doesn’t count)', () => {
    const profile = ownerProfileSchema.parse({
      id: 91,
      fullName: 'sarbjeet',
      email: 'a@b.in',
      phone: '9811000003',
      location: null,
      bio: '',
      avatar: '/logo.webp',
      experience: null,
    });
    expect(profileCompletion(profile)).toBe(43);
  });

  it('lead statuses: missing or unknown is New; groups count and filter the same statuses', () => {
    expect(lead({ status: null }).status).toBe('New');
    expect(lead({ status: 'warm' }).status).toBe('Warm');
    const leads = [
      lead({ id: 1, status: 'New' }),
      lead({ id: 2, status: 'Warm' }),
      lead({ id: 3, status: 'Contacted' }),
      lead({ id: 4, status: 'Closed' }),
      lead({ id: 5, status: 'Hot' }),
    ];
    expect(leadGroupCounts(leads)).toEqual({ all: 5, new: 1, contacted: 2, converted: 1 });
    // The website counts Contacted + Warm but filters only Contacted; the app filters both
    expect(leads.filter((item) => inLeadGroup(item, 'contacted')).map((item) => item.id)).toEqual([
      '2',
      '3',
    ]);
  });

  it('lead search (name, email, phone) and newest first', () => {
    const leads = [
      lead({ id: 1, name: 'Ravi', email: 'r@x.in', phone: '9811000001', createdAt: '2026-11-01' }),
      lead({
        id: 2,
        name: 'Asha',
        email: 'asha@y.in',
        phone: '9811000002',
        createdAt: '2026-12-01',
      }),
    ];
    expect(searchLeads(leads, 'ASHA').map((item) => item.id)).toEqual(['2']);
    expect(searchLeads(leads, '000001').map((item) => item.id)).toEqual(['1']);
    expect(newestLeads(leads).map((item) => item.id)).toEqual(['2', '1']);
  });

  it('recent activity: the 6 latest listings; times like the website', () => {
    const listings = Array.from({ length: 8 }, (_, index) => ({
      id: String(index),
      title: `L${index}`,
      locality: null,
      city: null,
      totalPrice: null,
      cover: null,
      photoCount: 0,
      status: 'PENDING' as const,
      submittedAt: index * 1000,
      rejectionReason: null,
    }));
    expect(recentActivity(listings).map((item) => item.id)).toEqual(['7', '6', '5', '4', '3', '2']);
    const now = 10 * 24 * 3_600_000;
    expect(timeAgo(now - 30_000, now)).toEqual({ unit: 'now', value: 0 });
    expect(timeAgo(now - 5 * 60_000, now)).toEqual({ unit: 'm', value: 5 });
    expect(timeAgo(now - 3 * 3_600_000, now)).toEqual({ unit: 'h', value: 3 });
    expect(timeAgo(now - 2 * 86_400_000, now)).toEqual({ unit: 'd', value: 2 });
    expect(timeAgo(0, now).unit).toBe('date');
  });
});
