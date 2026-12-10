import { AuthError } from '../auth/types';
import type { ListingPayload, ListingPhoto } from '../domain/post-property';
import {
  propertyListingResponseSchema,
  propertyListingsResponseSchema,
  type PropertyListing,
} from '../schemas/property-listing';
import { assertWriteAllowed } from '../write-guard';
import { toMyListing, type ListingService, type MyListing, type SaveListingOptions } from './types';

/**
 * The website's owner / broker listing endpoints (user decision, 4 Dec 2026), with the access
 * token from the owner sign-in as `Authorization: Bearer`:
 *
 *   POST   {apiBaseUrl}user/property-listings        multipart: property (JSON) + images[] → 201 { property }
 *   PUT    {apiBaseUrl}user/property-listings/{id}   same parts; images are ADDED            → 200 { property }
 *   GET    {apiBaseUrl}user/property-listings        → { properties[] }
 *   GET    {apiBaseUrl}user/property-listings/{id}   → { property }   (403/404: not yours / gone)
 *   DELETE {apiBaseUrl}user/property-listings/{id}   → { success }
 *
 * Drafts are `approvalStatus: "DRAFT", isUserSubmitted: false`; submitting sends "PENDING".
 * The backend doesn't check photos itself, so the app applies the website's rules before this
 * (domain/post-property: images only, ≤ 5 MB, rectangular between 3:1 and 1:3).
 */

/** A React Native multipart part: a text part with its own content type */
type TextPart = { string: string; type: string };
/** A React Native multipart part: a file on the phone */
type FilePart = { uri: string; name: string; type: string };

export class ApiListingService implements ListingService {
  readonly kind = 'api' as const;

  constructor(private readonly apiBaseUrl: string) {}

  private url(id?: string) {
    return `${this.apiBaseUrl}user/property-listings${id ? `/${encodeURIComponent(id)}` : ''}`;
  }

  private async request(
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    url: string,
    accessToken: string,
    body?: FormData,
  ): Promise<unknown> {
    assertWriteAllowed(method, url);
    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' },
        body,
      });
    } catch {
      throw new AuthError('network', 'No internet connection. Your draft is saved; try again.');
    }
    const json = (await response.json().catch(() => null)) as { message?: string } | null;
    if (response.status === 401) {
      throw new AuthError('unauthorized', 'Your session has expired. Please sign in again.');
    }
    if (response.status === 403 || response.status === 404) {
      throw new AuthError('validation', 'This listing was not found in your account.');
    }
    if (!response.ok) {
      throw new AuthError(
        response.status >= 500 ? 'server' : 'validation',
        json?.message?.replace(/^Failed to (create|update) property listing:\s*/i, '') ||
          'Something went wrong on our side. Please try again.',
      );
    }
    return json;
  }

  async save(
    accessToken: string,
    payload: ListingPayload,
    photos: ListingPhoto[],
    { submit, id }: SaveListingOptions,
  ): Promise<MyListing> {
    const property = {
      ...payload,
      approvalStatus: submit ? 'PENDING' : 'DRAFT',
      isUserSubmitted: submit,
    };
    const form = new FormData();
    // The website sends `property` as an application/json Blob; React Native sends the same
    // part as text with that content type
    form.append('property', {
      string: JSON.stringify(property),
      type: 'application/json',
    } satisfies TextPart as unknown as Blob);
    photos.forEach((photo, index) => {
      form.append('images', {
        uri: photo.uri,
        name: `photo-${index + 1}.jpg`,
        type: 'image/jpeg',
      } satisfies FilePart as unknown as Blob);
    });
    const json = await this.request(id ? 'PUT' : 'POST', this.url(id), accessToken, form);
    const parsed = propertyListingResponseSchema.safeParse(json);
    if (!parsed.success) {
      throw new AuthError('server', 'Saved, but the answer could not be read. Check My listings.');
    }
    return toMyListing(parsed.data.property);
  }

  async list(accessToken: string): Promise<MyListing[]> {
    const json = await this.request('GET', this.url(), accessToken);
    const parsed = propertyListingsResponseSchema.safeParse(json);
    if (!parsed.success) throw new AuthError('server', 'Your listings could not be read.');
    return parsed.data.properties.map(toMyListing).sort((a, b) => b.submittedAt - a.submittedAt);
  }

  async get(accessToken: string, id: string): Promise<PropertyListing> {
    const json = await this.request('GET', this.url(id), accessToken);
    const parsed = propertyListingResponseSchema.safeParse(json);
    if (!parsed.success) throw new AuthError('server', 'This listing could not be read.');
    return parsed.data.property;
  }

  async remove(accessToken: string, id: string): Promise<void> {
    await this.request('DELETE', this.url(id), accessToken);
  }
}
