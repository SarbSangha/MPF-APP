import { AuthError } from '../auth/types';
import type { ListingPayload, ListingPhoto } from '../domain/post-property';
import { assertWriteAllowed } from '../write-guard';
import type { ListingService, MyListing } from './types';

/**
 * Expected backend contract for posting a property from the app. The website's
 * `POST user/property-listings` authenticates with its cookie session, so the app needs the same
 * endpoints accepting `Authorization: Bearer {accessToken}` (backend #2 and #6):
 *
 *   POST {apiBaseUrl}user/property-listings   multipart: `property` (JSON = ListingPayload,
 *        approvalStatus "PENDING", isUserSubmitted true) + `images[]` (JPEG, each ≤ 5 MB)
 *                                              → 201 { id, title, approvalStatus, … }
 *   GET  {apiBaseUrl}user/property-listings    → 200 MyListing[]
 *
 * Until those exist this stub refuses every call, and writes go through assertWriteAllowed.
 */
export class ApiListingService implements ListingService {
  readonly kind = 'api' as const;

  constructor(private readonly apiBaseUrl: string) {}

  private refuse<T>(method: string, path: string): Promise<T> {
    return Promise.resolve().then(() => {
      assertWriteAllowed(method, `${this.apiBaseUrl}${path}`);
      throw new AuthError('not-configured', 'Posting a property is not available yet.');
    });
  }

  submit(_accessToken: string, _payload: ListingPayload, _photos: ListingPhoto[]) {
    return this.refuse<MyListing>('POST', 'user/property-listings');
  }

  list(_accessToken: string) {
    return this.refuse<MyListing[]>('GET', 'user/property-listings');
  }
}
