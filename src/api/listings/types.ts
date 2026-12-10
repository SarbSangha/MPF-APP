import type { ListingPayload, ListingPhoto } from '../domain/post-property';
import { imageUrl } from '../images';
import type { ListingApprovalStatus, PropertyListing } from '../schemas/property-listing';

/**
 * The website's moderation states for an owner-posted property (`approvalStatus`): a DRAFT is
 * saved but not sent; PENDING waits for the admin team; APPROVED is live on /properties;
 * REJECTED / REQUIRES_CHANGES come back with a reason.
 */
export type ListingStatus = ListingApprovalStatus;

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
  /** Why the admin team rejected it or asked for changes */
  rejectionReason: string | null;
}

/** Save as a draft (not sent for approval) or submit; `id` updates an existing listing. */
export interface SaveListingOptions {
  submit: boolean;
  id?: string;
}

/**
 * Posts a property for moderation and manages the user's own listings, like the website's
 * portal. The UI only talks to this, so the real backend and the mock are interchangeable.
 */
export interface ListingService {
  readonly kind: 'mock' | 'api';
  /** Creates or updates a listing. `photos` are the new ones to upload; saved ones stay. */
  save(
    accessToken: string,
    payload: ListingPayload,
    photos: ListingPhoto[],
    options: SaveListingOptions,
  ): Promise<MyListing>;
  list(accessToken: string): Promise<MyListing[]>;
  /** One of the user's listings, every field (to edit it) */
  get(accessToken: string, id: string): Promise<PropertyListing>;
  remove(accessToken: string, id: string): Promise<void>;
}

const STATUSES: readonly string[] = [
  'DRAFT',
  'PENDING',
  'APPROVED',
  'REJECTED',
  'REQUIRES_CHANGES',
] satisfies ListingStatus[];

/** The backend's status; a listing without one is PENDING, as the website shows it. */
export function listingStatus(value: string | null | undefined): ListingStatus {
  const upper = (value ?? '').toUpperCase();
  return (STATUSES.includes(upper) ? upper : 'PENDING') as ListingStatus;
}

/** Full URL of a listing photo from the backend's path ("property-listings/42/1764…_0.jpg") */
export function listingPhotoUrl(listingId: string, path: string): string | null {
  // Absolute already (the mock keeps the phone's own file URIs)
  if (/^(https?|file|content):/i.test(path)) return path;
  const id = Number(listingId);
  if (!Number.isFinite(id)) return null;
  return imageUrl({ type: 'owner-listing', listingId: id, file: path.split('/').pop() });
}

const time = (value: string | null | undefined) => {
  const parsed = value ? Date.parse(value) : NaN;
  return Number.isFinite(parsed) ? parsed : 0;
};

/** The "My listings" row from the backend's listing (the website's card) */
export function toMyListing(listing: PropertyListing): MyListing {
  const cover = listing.imageUrls[0];
  return {
    id: listing.id,
    title:
      listing.title?.trim() ||
      listing.projectName?.trim() ||
      [listing.listingType, listing.subType].filter(Boolean).join(' ') ||
      'Property listing',
    locality: listing.locality?.trim() || null,
    city: listing.city?.trim() || null,
    totalPrice: listing.totalPrice,
    cover: cover ? listingPhotoUrl(listing.id, cover) : null,
    photoCount: listing.imageUrls.length,
    status: listingStatus(listing.approvalStatus),
    submittedAt: time(listing.updatedAt) || time(listing.createdAt),
    rejectionReason: listing.rejectionReason?.trim() || null,
  };
}
