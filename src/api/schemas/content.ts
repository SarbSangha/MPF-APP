import { z } from 'zod';

import { faqSchema, num, text } from './common';

const blogSummarySchema = z.object({
  id: num,
  blogTitle: z.string(),
  slugUrl: z.string(),
  blogImage: text,
  authorName: text,
  blogCategory: text,
  blogMetaDescription: text,
  cityName: text,
  createdAt: text,
});
export type BlogSummary = z.output<typeof blogSummarySchema>;

/** GET blog/get — a Spring Page (0-based `number`) */
export const blogPageSchema = z.object({
  content: z.array(blogSummarySchema),
  totalElements: z.number(),
  totalPages: z.number(),
  number: z.number(),
  last: z.boolean(),
});
export type BlogPage = z.output<typeof blogPageSchema>;

/** GET blog/get/{slug} */
export const blogDetailSchema = blogSummarySchema.extend({
  /** HTML */
  blogDescription: text,
  blogKeywords: text,
});
export type BlogDetail = z.output<typeof blogDetailSchema>;

/**
 * GET listing-page-contents/get-by-slug — admin SEO copy for listing pages.
 * Returns `{}` when a page has no content, so every field is optional.
 */
export const listingPageContentSchema = z.object({
  pageSlug: text,
  heading: text,
  intro: text,
  /** HTML */
  content: text,
});

/** GET listing-page-faqs/get/{slug} */
export const listingPageFaqsSchema = z.array(faqSchema);
