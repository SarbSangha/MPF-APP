import { z } from 'zod';

/**
 * The website's owner / broker portal (my-property-fact (adminside)/portal): the dashboard
 * numbers, the buyer leads on the user's listings and the full profile. Shapes checked against
 * the live backend on 4 Dec 2026 (user/dashboard-stats, users/me, enquiry/get-user-leads).
 */

const count = z
  .number()
  .nullish()
  .transform((value) => value ?? 0);
const text = z.string().nullish();

/** GET user/dashboard-stats */
export const dashboardStatsSchema = z.object({
  totalListings: count,
  liveListings: count,
  pendingListings: count,
  draftListings: count,
  rejectedListings: count,
  enquiryCount: count,
  addedThisMonth: count,
  cityCount: count,
  builderCount: count,
  amenityCount: count,
  propertyTypeCount: count,
});
export type DashboardStats = z.output<typeof dashboardStatsSchema>;

/** The website's lead statuses (Leads page), in order; no status = New */
export const LEAD_STATUSES = ['New', 'Contacted', 'Warm', 'Hot', 'Converted', 'Closed'] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const leadStatusOf = (value: string | null | undefined): LeadStatus =>
  LEAD_STATUSES.find((status) => status.toLowerCase() === (value ?? '').trim().toLowerCase()) ??
  'New';

/** GET enquiry/get-user-leads: a bare array */
export const ownerLeadSchema = z
  .object({
    id: z.union([z.number(), z.string()]).transform(String),
    name: text,
    email: text,
    phone: z
      .union([z.string(), z.number()])
      .nullish()
      .transform((value) => (value == null ? null : String(value))),
    propertyId: z
      .union([z.number(), z.string()])
      .nullish()
      .transform((value) => (value == null || value === '' || value === 0 ? null : String(value))),
    status: text.transform((value) => leadStatusOf(value)),
    message: text,
    createdAt: text,
    updatedAt: text,
    enquiryFrom: text,
    pageName: text,
  })
  .passthrough();
export type OwnerLead = z.output<typeof ownerLeadSchema>;
export const ownerLeadsSchema = z.array(z.unknown()).transform((rows) =>
  rows.flatMap((row) => {
    const parsed = ownerLeadSchema.safeParse(row);
    return parsed.success ? [parsed.data] : [];
  }),
);

/** GET users/me (the portal's Profile page reads these) */
export const ownerProfileSchema = z
  .object({
    id: z.union([z.number(), z.string()]).transform(String),
    fullName: text,
    email: text,
    phone: z
      .union([z.string(), z.number()])
      .nullish()
      .transform((value) => (value == null ? null : String(value))),
    location: text,
    bio: text,
    avatar: text,
    experience: text,
    rating: z.number().nullish(),
    totalDeals: z.number().nullish(),
    verified: z.boolean().nullish(),
    createdAt: text,
  })
  .passthrough();
export type OwnerProfile = z.output<typeof ownerProfileSchema>;

/** PUT users/me: what the portal's Profile page lets you change (email can't change) */
export interface OwnerProfileEdit {
  fullName: string;
  phone: string;
  location: string;
  experience: string;
  bio: string;
}

export interface PortalService {
  readonly kind: 'mock' | 'api';
  stats(accessToken: string): Promise<DashboardStats>;
  /** Leads on the user's own listings (the website keeps only leads with a property) */
  leads(accessToken: string): Promise<OwnerLead[]>;
  setLeadStatus(accessToken: string, leadId: string, status: LeadStatus): Promise<void>;
  profile(accessToken: string): Promise<OwnerProfile>;
  updateProfile(accessToken: string, edit: OwnerProfileEdit): Promise<OwnerProfile>;
}
