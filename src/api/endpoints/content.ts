import { api } from '../client';
import {
  blogDetailSchema,
  blogPageSchema,
  listingPageContentSchema,
  listingPageFaqsSchema,
  type BlogDetail,
  type BlogPage,
  type BlogSummary,
} from '../schemas/content';
import { orNotFound } from './shared';

export const BLOG_PAGE_SIZE = 10;

/** `page` is 0-based here (Spring Page), unlike the project listing. */
export function getBlogPage(
  { page, size = BLOG_PAGE_SIZE }: { page: number; size?: number },
  signal?: AbortSignal,
): Promise<BlogPage> {
  return api.get('blog/get', {
    schema: blogPageSchema,
    params: { page, size, from: 'blog', search: '' },
    signal,
  });
}

/**
 * Every blog summary in one request (246 posts, 154 KB on 12 Oct 2026), newest first, for search
 * on the device: the API's `search` param does not filter (verified 12 Oct 2026) and the website
 * searches on its own server. Never call `blog/get-all` (12 MB, includes every post body).
 */
const ALL_BLOGS_SIZE = 500;
export async function getAllBlogSummaries(signal?: AbortSignal): Promise<BlogSummary[]> {
  const page = await getBlogPage({ page: 0, size: ALL_BLOGS_SIZE }, signal);
  return page.content;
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
