import type { MockAuthService } from '../auth/mock';
import { AuthError } from '../auth/types';
import type { MockBackend } from '../mock-backend';
import { propertyListingSchema } from '../schemas/property-listing';
import {
  ownerLeadSchema,
  type DashboardStats,
  type LeadStatus,
  type OwnerLead,
  type OwnerProfile,
  type OwnerProfileEdit,
  type PortalService,
} from './types';

const LEADS_KEY = 'leads';
const PROFILE_KEY = 'profile';

/**
 * Stand-in for the portal endpoints in development builds. The numbers are worked out from the
 * mock account's listings the way the server does; leads are whatever the account holds (none
 * until a test adds some); the profile extras live on the account. Production builds refuse it.
 */
export class MockPortalService implements PortalService {
  readonly kind = 'mock' as const;

  constructor(
    private readonly options: {
      appEnv: 'development' | 'staging' | 'production';
      backend: MockBackend;
      auth: Pick<MockAuthService, 'accountFor'>;
      now?: () => number;
    },
  ) {}

  private account(accessToken: string) {
    if (this.options.appEnv === 'production') {
      throw new AuthError('not-configured', 'The owner dashboard is not available yet.');
    }
    return this.options.auth.accountFor(accessToken);
  }

  private listings(phone: string) {
    const stored = this.options.backend.account(phone)?.data.listings;
    return (Array.isArray(stored) ? stored : []).flatMap((item) => {
      const parsed = propertyListingSchema.safeParse(item);
      return parsed.success ? [parsed.data] : [];
    });
  }

  private storedLeads(phone: string): OwnerLead[] {
    const stored = this.options.backend.account(phone)?.data[LEADS_KEY];
    return (Array.isArray(stored) ? stored : []).flatMap((item) => {
      const parsed = ownerLeadSchema.safeParse(item);
      return parsed.success ? [parsed.data] : [];
    });
  }

  async stats(accessToken: string): Promise<DashboardStats> {
    const { phone } = this.account(accessToken);
    const listings = this.listings(phone);
    const now = new Date((this.options.now ?? Date.now)());
    const status = (value: string) =>
      listings.filter((listing) => listing.approvalStatus === value).length;
    const distinct = (values: (string | number | null | undefined)[]) =>
      new Set(values.filter((value) => value !== null && value !== undefined && value !== '')).size;
    return {
      totalListings: listings.length,
      liveListings: status('APPROVED'),
      pendingListings: status('PENDING'),
      draftListings: status('DRAFT'),
      rejectedListings: status('REJECTED'),
      enquiryCount: this.storedLeads(phone).length,
      addedThisMonth: listings.filter((listing) => {
        const created = new Date(listing.createdAt ?? 0);
        return created.getFullYear() === now.getFullYear() && created.getMonth() === now.getMonth();
      }).length,
      cityCount: distinct(listings.map((listing) => listing.city?.trim().toLowerCase())),
      builderCount: distinct(listings.map((listing) => listing.builderName?.trim().toLowerCase())),
      amenityCount: distinct(listings.flatMap((listing) => listing.amenityIds)),
      propertyTypeCount: distinct(listings.map((listing) => listing.subType)),
    };
  }

  async leads(accessToken: string): Promise<OwnerLead[]> {
    return this.storedLeads(this.account(accessToken).phone).filter((lead) => lead.propertyId);
  }

  async setLeadStatus(accessToken: string, leadId: string, status: LeadStatus): Promise<void> {
    const { phone } = this.account(accessToken);
    const leads = this.storedLeads(phone);
    if (!leads.some((lead) => lead.id === leadId)) {
      throw new AuthError('validation', 'This lead was not found.');
    }
    this.options.backend.update(phone, (account) => {
      account.data[LEADS_KEY] = leads.map((lead) =>
        lead.id === leadId ? { ...lead, status, updatedAt: new Date().toISOString() } : lead,
      );
    });
  }

  async profile(accessToken: string): Promise<OwnerProfile> {
    const account = this.account(accessToken);
    const extra = (account.data[PROFILE_KEY] ?? {}) as Partial<OwnerProfile>;
    return {
      id: account.id,
      fullName: account.name || null,
      email: account.email || null,
      phone: account.phone,
      location: extra.location ?? null,
      bio: extra.bio ?? null,
      avatar: null,
      experience: extra.experience ?? null,
      rating: 0,
      totalDeals: 0,
      verified: true,
      createdAt: extra.createdAt ?? null,
    };
  }

  async updateProfile(accessToken: string, edit: OwnerProfileEdit): Promise<OwnerProfile> {
    const { phone } = this.account(accessToken);
    const optional = (value: string) => value.trim() || null;
    this.options.backend.update(phone, (account) => {
      account.name = edit.fullName.trim();
      account.data[PROFILE_KEY] = {
        ...((account.data[PROFILE_KEY] as object | undefined) ?? {}),
        location: optional(edit.location),
        bio: optional(edit.bio),
        experience: optional(edit.experience),
      };
    });
    return this.profile(accessToken);
  }
}
