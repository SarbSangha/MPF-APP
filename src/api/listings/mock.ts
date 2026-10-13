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
import type { ListingService, MyListing } from './types';

const DATA_KEY = 'listings';

/** Outcome of the next submit, for trying the error and offline states (development only). */
export type MockListingOutcome = 'success' | 'server-error' | 'offline';

/**
 * Stand-in for `POST user/property-listings` until the app has an authenticated endpoint
 * (the website's needs its cookie session). Nothing is uploaded: the listing is stored on the
 * mock account with the photos' local URIs, status PENDING as the website sets on submit.
 * Development and staging only; production builds refuse.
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

  private read(phone: string): MyListing[] {
    const stored = this.options.backend.account(phone)?.data[DATA_KEY];
    return Array.isArray(stored) ? (stored as MyListing[]) : [];
  }

  async submit(
    accessToken: string,
    payload: ListingPayload,
    photos: ListingPhoto[],
  ): Promise<MyListing> {
    const phone = await this.begin(accessToken);
    if (photos.length < MIN_PHOTOS || photos.length > MAX_PHOTOS) {
      throw new AuthError('validation', 'Add between 1 and 15 photos.');
    }
    if (photos.some((photo) => photo.size !== null && photo.size > MAX_PHOTO_BYTES)) {
      throw new AuthError('validation', 'Each photo must be under 5 MB.');
    }
    if (!payload.contactPhone || !payload.projectName || !payload.city) {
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
    const existing = this.read(phone);
    const now = (this.options.now ?? Date.now)();
    const listing: MyListing = {
      id: `mock-listing-${now}-${existing.length + 1}`,
      title: payload.title,
      locality: payload.locality,
      city: payload.city,
      totalPrice: payload.totalPrice,
      cover: photos[0]?.uri ?? null,
      photoCount: photos.length,
      status: payload.approvalStatus,
      submittedAt: now,
    };
    this.options.backend.update(phone, (account) => {
      account.data[DATA_KEY] = [listing, ...existing];
    });
    logger.debug('[listings:mock] listing (not sent anywhere)', payload);
    return listing;
  }

  async list(accessToken: string): Promise<MyListing[]> {
    return this.read(await this.begin(accessToken));
  }
}
