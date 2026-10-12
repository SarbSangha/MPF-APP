import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';

import { latestPropertyPeriod } from './domain/blog';
import {
  getAmenities,
  getBuilderDetail,
  getBuilders,
  getCityDetail,
  getNearbyBenefits,
  getProjectStatuses,
  getProjectTypes,
  getTestimonials,
} from './endpoints/catalog';
import {
  getAllBlogSummaries,
  getBlogDetail,
  getBlogPage,
  getListingPageContent,
  getListingPageFaqs,
} from './endpoints/content';
import {
  getLatestProperty,
  getProjectDetail,
  getProjectListing,
  type ProjectListingParams,
} from './endpoints/projects';
import { queryKeys } from './query-keys';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/**
 * Freshness per kind of data. Listings change often; reference data rarely.
 * Features call these with useQuery / useInfiniteQuery; screens never call fetch directly.
 */
export const STALE = {
  listing: 5 * MINUTE,
  detail: 15 * MINUTE,
  content: 30 * MINUTE,
  reference: 24 * HOUR,
} as const;

export const projectQueries = {
  listing: (params: Omit<ProjectListingParams, 'page'>) =>
    infiniteQueryOptions({
      queryKey: queryKeys.projects.listing(params),
      queryFn: ({ pageParam, signal }) => getProjectListing({ ...params, page: pageParam }, signal),
      initialPageParam: 1,
      getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
      staleTime: STALE.listing,
    }),
  detail: (slug: string) =>
    queryOptions({
      queryKey: queryKeys.projects.detail(slug),
      queryFn: ({ signal }) => getProjectDetail(slug, signal),
      staleTime: STALE.detail,
    }),
};

export const builderQueries = {
  list: () =>
    queryOptions({
      queryKey: queryKeys.builders.list(),
      queryFn: ({ signal }) => getBuilders(signal),
      staleTime: STALE.reference,
    }),
  detail: (slug: string) =>
    queryOptions({
      queryKey: queryKeys.builders.detail(slug),
      queryFn: ({ signal }) => getBuilderDetail(slug, signal),
      staleTime: STALE.detail,
    }),
};

export const cityQueries = {
  detail: (slug: string) =>
    queryOptions({
      queryKey: queryKeys.cities.detail(slug),
      queryFn: ({ signal }) => getCityDetail(slug, signal),
      staleTime: STALE.content,
    }),
};

export const catalogQueries = {
  projectTypes: () =>
    queryOptions({
      queryKey: queryKeys.catalog.projectTypes(),
      queryFn: ({ signal }) => getProjectTypes(signal),
      staleTime: STALE.reference,
    }),
  projectStatuses: () =>
    queryOptions({
      queryKey: queryKeys.catalog.projectStatuses(),
      queryFn: ({ signal }) => getProjectStatuses(signal),
      staleTime: STALE.reference,
    }),
  amenities: () =>
    queryOptions({
      queryKey: queryKeys.catalog.amenities(),
      queryFn: ({ signal }) => getAmenities(signal),
      staleTime: STALE.reference,
    }),
  nearbyBenefits: () =>
    queryOptions({
      queryKey: queryKeys.catalog.nearbyBenefits(),
      queryFn: ({ signal }) => getNearbyBenefits(signal),
      staleTime: STALE.reference,
    }),
  testimonials: () =>
    queryOptions({
      queryKey: queryKeys.catalog.testimonials(),
      queryFn: ({ signal }) => getTestimonials(signal),
      staleTime: STALE.content,
    }),
};

export const blogQueries = {
  list: () =>
    infiniteQueryOptions({
      queryKey: queryKeys.blog.list(),
      queryFn: ({ pageParam, signal }) => getBlogPage({ page: pageParam }, signal),
      initialPageParam: 0,
      getNextPageParam: (last) => (last.last ? undefined : last.number + 1),
      staleTime: STALE.content,
    }),
  /** The newest posts: Home's articles and a post's "Related Blogs" (the website shows 3) */
  latest: (count: number) =>
    queryOptions({
      queryKey: queryKeys.blog.latest(count),
      queryFn: async ({ signal }) => (await getBlogPage({ page: 0, size: count }, signal)).content,
      staleTime: STALE.content,
    }),
  /** All summaries, for search on the device */
  summaries: () =>
    queryOptions({
      queryKey: queryKeys.blog.summaries(),
      queryFn: ({ signal }) => getAllBlogSummaries(signal),
      staleTime: STALE.content,
    }),
  latestProperty: (now: number) =>
    queryOptions({
      queryKey: queryKeys.blog.latestProperty(latestPropertyPeriod(now)),
      queryFn: ({ signal }) => getLatestProperty(now, signal),
      staleTime: STALE.reference,
    }),
  detail: (slug: string) =>
    queryOptions({
      queryKey: queryKeys.blog.detail(slug),
      queryFn: ({ signal }) => getBlogDetail(slug, signal),
      staleTime: STALE.content,
    }),
};

export const listingPageQueries = {
  content: (slug: string) =>
    queryOptions({
      queryKey: queryKeys.listingPages.content(slug),
      queryFn: ({ signal }) => getListingPageContent(slug, signal),
      staleTime: STALE.content,
    }),
  faqs: (slug: string) =>
    queryOptions({
      queryKey: queryKeys.listingPages.faqs(slug),
      queryFn: ({ signal }) => getListingPageFaqs(slug, signal),
      staleTime: STALE.content,
    }),
};
