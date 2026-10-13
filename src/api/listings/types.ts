import type { ListingPayload, ListingPhoto } from '../domain/post-property';

/** The website's moderation states for an owner-posted property (`approvalStatus`). */
export type ListingStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

/** A property the user posted, as "My listings" shows it. */
export interface MyListing {
  id: string;
  title: string;
  locality: string | null;
  city: string | null;
  /** Rupees, when the owner gave a price */
  totalPrice: number | null;
  /** The first photo */
  cover: string | null;
  photoCount: number;
  status: ListingStatus;
  submittedAt: number;
}

/**
 * Posts a property for moderation and lists the user's own. The UI only talks to this, so the
 * real backend (ApiListingService) replaces the mock without UI changes.
 */
export interface ListingService {
  readonly kind: 'mock' | 'api';
  submit(accessToken: string, payload: ListingPayload, photos: ListingPhoto[]): Promise<MyListing>;
  list(accessToken: string): Promise<MyListing[]>;
}
