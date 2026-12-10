import type { PersistedClient, Persister } from '@tanstack/react-query-persist-client';
import { z } from 'zod';

import {
  amenitiesSchema,
  featuresSchema,
  builderDetailSchema,
  cityDetailSchema,
  nearbyBenefitsSchema,
  projectStatusesSchema,
  projectTypesSchema,
  testimonialsSchema,
} from './schemas/catalog';
import {
  blogDetailSchema,
  blogPageSchema,
  listingPageContentSchema,
  listingPageFaqsSchema,
} from './schemas/content';
import {
  projectDetailSchema,
  projectListingPageSchema,
  projectSummarySchema,
} from './schemas/project';

/**
 * Bump when the shape a query returns changes (a schema, an endpoint's post-processing, or a
 * query key). It is part of the cache buster, so data saved by an older build is discarded
 * instead of being rendered by code that expects a different shape. A test
 * (__tests__/persisted-cache.test.ts) fails when src/api/schemas changes without a bump.
 */
export const CACHE_SCHEMA_VERSION = 5;

const infinite = <S extends z.ZodType>(page: S) =>
  z.object({ pages: z.array(page), pageParams: z.array(z.unknown()) });

const builderListOutput = z.array(
  z.object({ id: z.number(), builderName: z.string(), slugUrl: z.string() }),
);

/** The shape each persisted query must have, by query key (src/api/query-keys.ts). */
export function schemaForKey(key: readonly unknown[]): z.ZodType | null {
  const [scope, kind] = key;
  const last = key[key.length - 1];
  switch (scope) {
    case 'projects':
      if (kind === 'detail') return projectDetailSchema;
      if (kind === 'listing') {
        if (last === 'count') return z.number();
        if (last === 'top-pick') return projectSummarySchema.nullable();
        return infinite(projectListingPageSchema);
      }
      return null;
    case 'builders':
      if (kind === 'list') return builderListOutput;
      if (kind === 'detail') return builderDetailSchema;
      return null;
    case 'cities':
      return kind === 'detail' ? cityDetailSchema : null;
    case 'catalog':
      switch (kind) {
        case 'project-types':
          return projectTypesSchema;
        case 'project-statuses':
          return projectStatusesSchema;
        case 'amenities':
          return amenitiesSchema;
        case 'features':
          return featuresSchema;
        case 'nearby-benefits':
          return nearbyBenefitsSchema;
        case 'testimonials':
          return testimonialsSchema;
        default:
          return null;
      }
    case 'blog':
      if (kind === 'list') return infinite(blogPageSchema);
      if (kind === 'detail') return blogDetailSchema;
      return null;
    case 'listing-pages':
      if (kind === 'content') return listingPageContentSchema;
      if (kind === 'faqs') return listingPageFaqsSchema;
      return null;
    default:
      return null;
  }
}

/**
 * Keeps only the restored queries whose data still matches today's schema. Anything unknown or
 * mismatched is dropped (it will simply be fetched again), so stale shapes from an older build
 * or a corrupted write can never reach a screen.
 */
export function validatePersistedClient(client: PersistedClient): {
  client: PersistedClient;
  dropped: number;
} {
  const queries = client.clientState?.queries ?? [];
  const kept = queries.filter((query) => {
    if (query.state.status !== 'success') return false;
    const schema = schemaForKey(query.queryKey);
    return schema ? schema.safeParse(query.state.data).success : false;
  });
  return {
    client: { ...client, clientState: { ...client.clientState, mutations: [], queries: kept } },
    dropped: queries.length - kept.length,
  };
}

/** Wraps a persister so everything it restores is validated first. */
export function withValidation(
  persister: Persister,
  onDropped?: (count: number) => void,
): Persister {
  return {
    persistClient: (client) => persister.persistClient(client),
    removeClient: () => persister.removeClient(),
    restoreClient: async () => {
      const restored = await persister.restoreClient();
      if (!restored) return restored;
      try {
        const { client, dropped } = validatePersistedClient(restored);
        if (dropped) onDropped?.(dropped);
        return client;
      } catch {
        // A cache we can't even read is worth less than a clean start
        await persister.removeClient();
        return undefined;
      }
    },
  };
}
