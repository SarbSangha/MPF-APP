/**
 * @jest-environment node
 */
/// <reference types="node" />
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { PersistedClient, Persister } from '@tanstack/react-query-persist-client';

import builderDetail from '../__fixtures__/builder-detail.json';
import projectDetail from '../__fixtures__/project-detail.json';
import projectListingPage from '../__fixtures__/project-listing-page.json';
import {
  CACHE_SCHEMA_VERSION,
  schemaForKey,
  validatePersistedClient,
  withValidation,
} from '../persisted-cache';
import { queryKeys } from '../query-keys';
import { builderDetailSchema } from '../schemas/catalog';
import { projectDetailSchema, projectListingPageSchema } from '../schemas/project';

const detail = projectDetailSchema.parse(projectDetail);
const page = projectListingPageSchema.parse(projectListingPage);
const builder = builderDetailSchema.parse(builderDetail);

const query = (queryKey: readonly unknown[], data: unknown, status = 'success') =>
  ({
    queryKey,
    queryHash: JSON.stringify(queryKey),
    state: { data, status, dataUpdatedAt: 1 },
  }) as unknown as PersistedClient['clientState']['queries'][number];

const client = (queries: ReturnType<typeof query>[]): PersistedClient => ({
  timestamp: Date.now(),
  buster: 'x',
  clientState: { mutations: [], queries },
});

const listingKey = queryKeys.projects.listing({ city: 'noida' });

describe('validatePersistedClient (restored cache is re-checked against the schemas)', () => {
  it('keeps data that matches today’s shapes', () => {
    const { client: result, dropped } = validatePersistedClient(
      client([
        query(queryKeys.projects.detail('ace-hanei'), detail),
        query(listingKey, { pages: [page], pageParams: [1] }),
        query([...listingKey, 'count'], 159),
        query([...queryKeys.projects.listing({ slug: 'x', limit: 1 }), 'top-pick'], null),
        query(queryKeys.builders.detail('ace'), builder),
        query(queryKeys.builders.list(), [{ id: 1, builderName: 'ACE', slugUrl: 'ace' }]),
      ]),
    );
    expect(dropped).toBe(0);
    expect(result.clientState.queries).toHaveLength(6);
  });

  it('drops data saved by an older build with a different shape, and anything unknown', () => {
    const { client: result, dropped } = validatePersistedClient(
      client([
        query(queryKeys.projects.detail('good'), detail),
        // Old shape: gallery images were plain strings; a screen mapping them would crash
        query(queryKeys.projects.detail('old'), { ...detail, galleryImages: ['a.jpg'] }),
        query(queryKeys.projects.detail('wrong'), { ...detail, projectName: 42 }),
        // Listing saved as a single page instead of { pages, pageParams }
        query(listingKey, page),
        query(queryKeys.builders.detail('ace'), { ...builder, projectList: 'none' }),
        query(['made-up-key'], { anything: true }),
        query(queryKeys.projects.detail('failed'), undefined, 'error'),
      ]),
    );
    expect(result.clientState.queries.map((q) => q.queryKey)).toEqual([
      queryKeys.projects.detail('good'),
    ]);
    expect(dropped).toBe(6);
  });

  it('every persisted query key has a schema', () => {
    const keys: (readonly unknown[])[] = [
      queryKeys.projects.detail('x'),
      listingKey,
      queryKeys.builders.list(),
      queryKeys.builders.detail('x'),
      queryKeys.catalog.projectTypes(),
      queryKeys.catalog.projectStatuses(),
      queryKeys.catalog.amenities(),
      queryKeys.catalog.nearbyBenefits(),
      queryKeys.catalog.testimonials(),
      queryKeys.blog.list(''),
      queryKeys.blog.detail('x'),
      queryKeys.listingPages.content('x'),
      queryKeys.listingPages.faqs('x'),
    ];
    for (const key of keys) expect(schemaForKey(key)).not.toBeNull();
  });
});

describe('withValidation (persister wrapper)', () => {
  const inner = (
    restored: PersistedClient | undefined | Error,
  ): Persister & { removed: number } => {
    const persister = {
      removed: 0,
      persistClient: jest.fn(),
      restoreClient: async () => {
        if (restored instanceof Error) throw restored;
        return restored;
      },
      removeClient: async () => {
        persister.removed += 1;
      },
    };
    return persister;
  };

  it('restores only valid queries and reports how many were dropped', async () => {
    const onDropped = jest.fn();
    const persister = withValidation(
      inner(
        client([
          query(queryKeys.projects.detail('good'), detail),
          query(queryKeys.projects.detail('bad'), { nope: true }),
        ]),
      ),
      onDropped,
    );
    const restored = await persister.restoreClient();
    expect(restored?.clientState.queries).toHaveLength(1);
    expect(onDropped).toHaveBeenCalledWith(1);
  });

  it('an unreadable cache is removed instead of crashing start-up', async () => {
    const broken = inner({ timestamp: 1, buster: 'x' } as unknown as PersistedClient);
    // clientState missing: treated as empty, nothing to drop
    await expect(withValidation(broken).restoreClient()).resolves.toMatchObject({
      clientState: { queries: [] },
    });

    const poisoned = inner(
      client([
        {
          get queryKey(): never {
            throw new Error('corrupt');
          },
        } as never,
      ]),
    );
    await expect(withValidation(poisoned).restoreClient()).resolves.toBeUndefined();
    expect(poisoned.removed).toBe(1);
  });

  it('passes through "nothing saved"', async () => {
    await expect(withValidation(inner(undefined)).restoreClient()).resolves.toBeUndefined();
  });
});

describe('cache schema version', () => {
  /**
   * Fingerprint of src/api/schemas at CACHE_SCHEMA_VERSION. If this fails you changed a schema:
   * bump CACHE_SCHEMA_VERSION in persisted-cache.ts (so data saved by older builds is discarded)
   * and update both values below.
   */
  const RECORDED = { version: 3, fingerprint: '242c579858589e53' };

  it('schemas did not change without a version bump', () => {
    const dir = join(__dirname, '..', 'schemas');
    const hash = createHash('sha256');
    for (const file of readdirSync(dir).sort()) {
      hash.update(file);
      hash.update(readFileSync(join(dir, file), 'utf8').replace(/\r\n/g, '\n'));
    }
    expect({ version: CACHE_SCHEMA_VERSION, fingerprint: hash.digest('hex').slice(0, 16) }).toEqual(
      RECORDED,
    );
  });
});
