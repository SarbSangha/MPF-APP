import { AuthError } from '../auth/types';
import { assertWriteAllowed } from '../write-guard';
import {
  dashboardStatsSchema,
  ownerLeadsSchema,
  ownerProfileSchema,
  type DashboardStats,
  type LeadStatus,
  type OwnerLead,
  type OwnerProfile,
  type OwnerProfileEdit,
  type PortalService,
} from './types';

/**
 * The portal endpoints the website calls (user decision, 4 Dec 2026), with the owner sign-in
 * token as `Authorization: Bearer`:
 *
 *   GET {apiBaseUrl}user/dashboard-stats                 → numbers (checked live, 4 Dec 2026)
 *   GET {apiBaseUrl}enquiry/get-user-leads               → [lead]
 *   PUT {apiBaseUrl}enquiry/update-status/{leadId}       { status }
 *   GET {apiBaseUrl}users/me                             → profile
 *   PUT {apiBaseUrl}users/me                             { fullName, phone, location, bio, avatar, experience }
 */
export class ApiPortalService implements PortalService {
  readonly kind = 'api' as const;

  constructor(private readonly apiBaseUrl: string) {}

  private async request(
    method: 'GET' | 'PUT',
    path: string,
    accessToken: string,
    body?: unknown,
  ): Promise<unknown> {
    const url = `${this.apiBaseUrl}${path}`;
    assertWriteAllowed(method, url);
    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: 'application/json',
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new AuthError('network', 'No internet connection. Please try again.');
    }
    const json = (await response.json().catch(() => null)) as { message?: string } | null;
    if (response.status === 401) {
      throw new AuthError('unauthorized', 'Your session has expired. Please sign in again.');
    }
    if (!response.ok) {
      throw new AuthError(
        response.status >= 500 ? 'server' : 'validation',
        json?.message || 'Something went wrong on our side. Please try again.',
      );
    }
    return json;
  }

  async stats(accessToken: string): Promise<DashboardStats> {
    const parsed = dashboardStatsSchema.safeParse(
      await this.request('GET', 'user/dashboard-stats', accessToken),
    );
    if (!parsed.success) throw new AuthError('server', 'Your dashboard could not be read.');
    return parsed.data;
  }

  async leads(accessToken: string): Promise<OwnerLead[]> {
    const parsed = ownerLeadsSchema.safeParse(
      await this.request('GET', 'enquiry/get-user-leads', accessToken),
    );
    // The website treats anything but an array as "no leads"
    if (!parsed.success) return [];
    // Like the website: an owner sees only leads on a property (super admins see all)
    return parsed.data.filter((lead) => lead.propertyId);
  }

  async setLeadStatus(accessToken: string, leadId: string, status: LeadStatus): Promise<void> {
    await this.request('PUT', `enquiry/update-status/${encodeURIComponent(leadId)}`, accessToken, {
      status,
    });
  }

  async profile(accessToken: string): Promise<OwnerProfile> {
    const parsed = ownerProfileSchema.safeParse(await this.request('GET', 'users/me', accessToken));
    if (!parsed.success) throw new AuthError('server', 'Your profile could not be read.');
    return parsed.data;
  }

  async updateProfile(accessToken: string, edit: OwnerProfileEdit): Promise<OwnerProfile> {
    const current = await this.profile(accessToken);
    const optional = (value: string) => value.trim() || null;
    const json = await this.request('PUT', 'users/me', accessToken, {
      fullName: edit.fullName.trim(),
      phone: optional(edit.phone),
      location: optional(edit.location),
      bio: optional(edit.bio),
      // The website sends the avatar back unchanged (no upload)
      avatar: current.avatar ?? null,
      experience: optional(edit.experience),
    });
    const parsed = ownerProfileSchema.safeParse(json);
    return parsed.success ? parsed.data : this.profile(accessToken);
  }
}
