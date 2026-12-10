import type { ListingStatus, MyListing } from '../listings/types';
import type { LeadStatus, OwnerLead, OwnerProfile } from '../portal/types';

/**
 * The owner / broker portal's display rules (my-property-fact (adminside)/portal:
 * _utils/userDisplay.js, ModernDashboard.jsx, leads/page.jsx, profile/page.jsx).
 * Delete when the API returns display values (persona label, activity feed).
 */

/**
 * The persona the portal shows. The website: OWNER → "Property Owner"; everything else, including
 * accounts with no OWNER / BROKER role (users/me has no userType), → "Broker / Agent".
 */
export function portalPersona(userType: string | null | undefined): 'OWNER' | 'BROKER' {
  return (userType ?? '').toUpperCase() === 'OWNER' ? 'OWNER' : 'BROKER';
}

/** "Good morning" before 12:00, "Good afternoon" before 17:00, then "Good evening" */
export function greetingKey(hour: number): 'morning' | 'afternoon' | 'evening' {
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

/** fullName → the part of the email before "@" → "" (the screen supplies a fallback) */
export function portalDisplayName(user: { name?: string | null; email?: string | null }): string {
  return user.name?.trim() || user.email?.split('@')[0]?.trim() || '';
}

/** Up to two initials for the avatar */
export function portalInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('');
}

/** The Profile page's completion: name, email, phone, location, bio, experience, avatar */
export function profileCompletion(profile: OwnerProfile): number {
  const fields = [
    profile.fullName,
    profile.email,
    profile.phone,
    profile.location,
    profile.bio,
    profile.experience,
    profile.avatar && profile.avatar !== '/logo.webp' ? profile.avatar : null,
  ];
  return Math.round((fields.filter((value) => value?.trim()).length / fields.length) * 100);
}

/**
 * The Leads page's cards, each with the statuses it counts. The website's Contacted card counts
 * Contacted + Warm and its Converted card Converted + Closed, but filters only the one status
 * when tapped; the app filters by the same statuses it counts.
 */
export const LEAD_GROUPS = {
  all: null,
  new: ['New'],
  contacted: ['Contacted', 'Warm'],
  converted: ['Converted', 'Closed'],
} as const satisfies Record<string, readonly LeadStatus[] | null>;
export type LeadGroup = keyof typeof LEAD_GROUPS;

export function inLeadGroup(lead: OwnerLead, group: LeadGroup): boolean {
  const statuses = LEAD_GROUPS[group] as readonly LeadStatus[] | null;
  return !statuses || statuses.includes(lead.status);
}

export function leadGroupCounts(leads: readonly OwnerLead[]): Record<LeadGroup, number> {
  return {
    all: leads.length,
    new: leads.filter((lead) => inLeadGroup(lead, 'new')).length,
    contacted: leads.filter((lead) => inLeadGroup(lead, 'contacted')).length,
    converted: leads.filter((lead) => inLeadGroup(lead, 'converted')).length,
  };
}

/** The search box: name, email or phone, any case */
export function searchLeads(leads: readonly OwnerLead[], query: string): OwnerLead[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...leads];
  return leads.filter((lead) =>
    [lead.name, lead.email, lead.phone].some((value) => value?.toLowerCase().includes(q)),
  );
}

/** Newest first */
export function newestLeads(leads: readonly OwnerLead[]): OwnerLead[] {
  const time = (lead: OwnerLead) => Date.parse(lead.createdAt ?? '') || 0;
  return [...leads].sort((a, b) => time(b) - time(a));
}

/** One line of "Recent Activity": what happened to a listing (the dashboard's messages) */
export interface ActivityItem {
  id: string;
  title: string;
  status: ListingStatus;
  at: number;
}

/** The dashboard's Recent Activity: the 6 most recently changed listings */
export function recentActivity(listings: readonly MyListing[], count = 6): ActivityItem[] {
  return [...listings]
    .sort((a, b) => b.submittedAt - a.submittedAt)
    .slice(0, count)
    .map((listing) => ({
      id: listing.id,
      title: listing.title,
      status: listing.status,
      at: listing.submittedAt,
    }));
}

/** "Just now", "5m ago", "3h ago", "2d ago", then the date (the dashboard's times) */
export function timeAgo(
  at: number,
  now: number,
): { unit: 'now' | 'm' | 'h' | 'd' | 'date'; value: number } {
  const minutes = Math.floor((now - at) / 60_000);
  if (minutes < 1) return { unit: 'now', value: 0 };
  if (minutes < 60) return { unit: 'm', value: minutes };
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return { unit: 'h', value: hours };
  const days = Math.floor(hours / 24);
  if (days < 7) return { unit: 'd', value: days };
  return { unit: 'date', value: at };
}
