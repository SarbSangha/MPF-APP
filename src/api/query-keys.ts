import type { ProjectListingParams } from './endpoints/projects';

/**
 * Every TanStack Query key in the app comes from here, so invalidation is predictable:
 * `queryClient.invalidateQueries({ queryKey: queryKeys.projects.all })` clears every project query.
 */
export const queryKeys = {
  projects: {
    all: ['projects'] as const,
    listing: (params: Omit<ProjectListingParams, 'page'>) =>
      ['projects', 'listing', params] as const,
    detail: (slug: string) => ['projects', 'detail', slug] as const,
  },
  builders: {
    all: ['builders'] as const,
    list: () => ['builders', 'list'] as const,
    detail: (slug: string) => ['builders', 'detail', slug] as const,
  },
  cities: {
    all: ['cities'] as const,
    detail: (slug: string) => ['cities', 'detail', slug] as const,
  },
  locateScore: (city: string, locality: string) => ['locate-score', city, locality] as const,
  ownerListings: {
    all: ['owner-listings'] as const,
    list: () => ['owner-listings', 'list'] as const,
    detail: (id: string) => ['owner-listings', 'detail', id] as const,
  },
  catalog: {
    projectTypes: () => ['catalog', 'project-types'] as const,
    projectStatuses: () => ['catalog', 'project-statuses'] as const,
    amenities: () => ['catalog', 'amenities'] as const,
    features: () => ['catalog', 'features'] as const,
    nearbyBenefits: () => ['catalog', 'nearby-benefits'] as const,
    testimonials: () => ['catalog', 'testimonials'] as const,
  },
  blog: {
    all: ['blog'] as const,
    list: () => ['blog', 'list'] as const,
    latest: (count: number) => ['blog', 'latest', count] as const,
    summaries: () => ['blog', 'summaries'] as const,
    latestProperty: (period: number) => ['blog', 'latest-property', period] as const,
    detail: (slug: string) => ['blog', 'detail', slug] as const,
  },
  listingPages: {
    content: (slug: string) => ['listing-pages', 'content', slug] as const,
    faqs: (slug: string) => ['listing-pages', 'faqs', slug] as const,
  },
} as const;
