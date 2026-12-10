import { logger } from '@/lib/logger';

import type { MockAuthService } from '../auth/mock';
import { AuthError } from '../auth/types';
import {
  MAX_PHOTO_BYTES,
  MAX_PHOTOS,
  MIN_PHOTOS,
  type ListingPayload,
  type ListingPhoto,
} from '../domain/post-property';
import type { MockBackend } from '../mock-backend';
import { propertyListingSchema, type PropertyListing } from '../schemas/property-listing';
import { toMyListing, type ListingService, type MyListing, type SaveListingOptions } from './types';

const DATA_KEY = 'listings';

/** Outcome of the next save, for trying the error and offline states (development only). */
export type MockListingOutcome = 'success' | 'server-error' | 'offline';

/**
 * Stand-in for the website's `user/property-listings` endpoints in development builds. Nothing
 * is uploaded: listings live on the mock account with the photos' local URIs, as the backend
 * would keep them (drafts, PENDING on submit, photos added on edit, delete). Production builds
 * refuse it.
 */
export class MockListingService implements ListingService {
  readonly kind = 'mock' as const;
  nextOutcome: MockListingOutcome = 'success';

  constructor(
    private readonly options: {
      appEnv: 'development' | 'staging' | 'production';
      backend: MockBackend;
      auth: Pick<MockAuthService, 'accountFor'>;
      now?: () => number;
      sleep?: (ms: number) => Promise<void>;
      latencyMs?: number;
    },
  ) {}

  private async begin(accessToken: string): Promise<string> {
    const { sleep, latencyMs = 900, appEnv, auth } = this.options;
    await (sleep ?? ((ms) => new Promise<void>((resolve) => setTimeout(resolve, ms))))(latencyMs);
    if (appEnv === 'production') {
      throw new AuthError('not-configured', 'Posting a property is not available yet.');
    }
    return auth.accountFor(accessToken).phone;
  }

  private read(phone: string): PropertyListing[] {
    const stored = this.options.backend.account(phone)?.data[DATA_KEY];
    if (!Array.isArray(stored)) return [];
    return stored.flatMap((item) => {
      const parsed = propertyListingSchema.safeParse(item);
      return parsed.success ? [parsed.data] : [];
    });
  }

  private write(phone: string, listings: PropertyListing[]) {
    this.options.backend.update(phone, (account) => {
      account.data[DATA_KEY] = listings;
    });
  }

  async save(
    accessToken: string,
    payload: ListingPayload,
    photos: ListingPhoto[],
    { submit, id }: SaveListingOptions,
  ): Promise<MyListing> {
    const phone = await this.begin(accessToken);
    const existing = this.read(phone);
    const previous = id ? existing.find((listing) => listing.id === id) : undefined;
    if (id && !previous) {
      throw new AuthError('validation', 'This listing was not found in your account.');
    }
    const photoCount = (previous?.imageUrls.length ?? 0) + photos.length;
    if (submit && (photoCount < MIN_PHOTOS || photoCount > MAX_PHOTOS)) {
      throw new AuthError('validation', `Add between ${MIN_PHOTOS} and ${MAX_PHOTOS} photos.`);
    }
    if (photos.some((photo) => photo.size !== null && photo.size > MAX_PHOTO_BYTES)) {
      throw new AuthError('validation', 'Each photo must be under 5 MB.');
    }
    if (submit && (!payload.contactPhone || !payload.projectName || !payload.city)) {
      throw new AuthError('validation', 'Some details are missing. Please check the form.');
    }
    const outcome = this.nextOutcome;
    this.nextOutcome = 'success';
    if (outcome === 'offline') {
      throw new AuthError('network', 'No internet connection. Your draft is saved; try again.');
    }
    if (outcome === 'server-error') {
      throw new AuthError('server', 'Something went wrong on our side. Please try again.');
    }
    const now = new Date((this.options.now ?? Date.now)()).toISOString();
    const listing = propertyListingSchema.parse({
      ...payload,
      id: previous?.id ?? `${Date.parse(now)}${existing.length + 1}`,
      imageUrls: [...(previous?.imageUrls ?? []), ...photos.map((photo) => photo.uri)],
      approvalStatus: submit ? 'PENDING' : 'DRAFT',
      createdAt: previous?.createdAt ?? now,
      updatedAt: now,
    });
    this.write(phone, [listing, ...existing.filter((item) => item.id !== listing.id)]);
    logger.debug('[listings:mock] listing saved on the phone (not sent anywhere)', payload);
    return toMyListing(listing);
  }

  async list(accessToken: string): Promise<MyListing[]> {
    return this.read(await this.begin(accessToken))
      .map(toMyListing)
      .sort((a, b) => b.submittedAt - a.submittedAt);
  }

  async get(accessToken: string, id: string): Promise<PropertyListing> {
    const listing = this.read(await this.begin(accessToken)).find((item) => item.id === id);
    if (!listing) throw new AuthError('validation', 'This listing was not found in your account.');
    return listing;
  }

  async remove(accessToken: string, id: string): Promise<void> {
    const phone = await this.begin(accessToken);
    this.write(
      phone,
      this.read(phone).filter((item) => item.id !== id),
    );
  }
}
