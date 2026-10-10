import { api } from '../client';
import {
  blogDetailSchema,
  blogPageSchema,
  listingPageContentSchema,
  listingPageFaqsSchema,
  type BlogDetail,
  type BlogPage,
} from '../schemas/content';
import { orNotFound } from './shared';

export const BLOG_PAGE_SIZE = 10;

/** `page` is 0-based here (Spring Page), unlike the project listing. */
export function getBlogPage(
  { page, search = '' }: { page: number; search?: string },
  signal?: AbortSignal,
): Promise<BlogPage> {
  return api.get('blog/get', {
    schema: blogPageSchema,
    params: { page, size: BLOG_PAGE_SIZE, from: 'blog', search },
    signal,
  });
}

export function getBlogDetail(slug: string, signal?: AbortSignal): Promise<BlogDetail> {
  const path = `blog/get/${encodeURIComponent(slug)}`;
  return orNotFound(path, () => api.get(path, { schema: blogDetailSchema, signal }));
}

/** SEO copy for a listing page such as "flats-in-noida". Empty object when none exists. */
export function getListingPageContent(slug: string, signal?: AbortSignal) {
  return api.get('listing-page-contents/get-by-slug', {
    schema: listingPageContentSchema,
    params: { slug },
    signal,
  });
}

export function getListingPageFaqs(slug: string, signal?: AbortSignal) {
  return api.get(`listing-page-faqs/get/${encodeURIComponent(slug)}`, {
    schema: listingPageFaqsSchema,
    signal,
  });
}
