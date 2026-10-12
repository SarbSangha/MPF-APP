import type { BlogSummary } from '../schemas/content';

/**
 * Website-only blog rules ((home)/blog/*, components/common/Blog*.jsx). The API returns raw rows;
 * the website decides what an excerpt, a by-line, a search match and a table of contents are.
 */

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** Titles from the CMS contain non-breaking spaces; the website replaces them before display. */
export function blogTitle(title: string): string {
  return title.replace(/\u00A0/g, ' ').trim();
}

/** The author's name, or the website's fallback: "Admin" on cards, "My Property Fact" on a post. */
export function blogAuthor(
  blog: { authorName?: string | null },
  whenEmpty: 'Admin' | 'My Property Fact',
): string {
  return blog.authorName?.trim() || whenEmpty;
}

/** Card excerpt: the first 35 words of the meta description, then " ..." (BlogListItem.jsx). */
export function blogExcerpt(metaDescription: string | null | undefined): string {
  const words = (metaDescription ?? '').split(/\s+/).filter(Boolean);
  return words.length ? `${words.slice(0, 35).join(' ')} ...` : '';
}

/**
 * "Oct 8, 2026" on cards and "October 8, 2026" on a post (the website's en-US medium/long dates).
 * `createdAt` has no time zone ("2026-10-08T16:26:12.95"), so the calendar date is read as written.
 */
export function formatBlogDate(
  createdAt: string | null | undefined,
  style: 'medium' | 'long',
): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(createdAt ?? '');
  if (!match) return '';
  const month = MONTHS[Number(match[2]) - 1];
  if (!month) return '';
  return `${style === 'medium' ? month.slice(0, 3) : month} ${Number(match[3])}, ${match[1]}`;
}

export const BLOG_SEARCH_MIN_LENGTH = 2;

/**
 * Blog search as the website does it (blog/actions.js): the API's `search` param does not filter,
 * so the full summary list is matched on title or meta description, case-insensitively, from
 * two characters. The list keeps the API's order (newest first).
 */
export function searchBlogs(blogs: readonly BlogSummary[], query: string): BlogSummary[] {
  const q = query.trim().toLowerCase();
  if (q.length < BLOG_SEARCH_MIN_LENGTH) return [];
  return blogs.filter(
    (blog) =>
      blog.blogTitle.toLowerCase().includes(q) ||
      (blog.blogMetaDescription ?? '').toLowerCase().includes(q),
  );
}

/** "Categories" under a post are its comma-separated keywords (blogpage.js). */
export function blogKeywords(keywords: string | null | undefined): string[] {
  return (keywords ?? '')
    .split(',')
    .map((keyword) => keyword.trim())
    .filter(Boolean);
}

export interface BlogSection {
  /** Heading text when the section starts with an H2 (a table-of-contents entry) */
  title: string | null;
  /** The section's HTML, heading included */
  html: string;
}

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&nbsp;': ' ',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&lt;': '<',
  '&gt;': '>',
  '&rsquo;': '’',
  '&lsquo;': '‘',
  '&ndash;': '–',
  '&mdash;': '—',
};

function headingText(inner: string): string {
  return inner
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, (entity) => ENTITIES[entity.toLowerCase()] ?? ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Prepares a post body the way the website does (blogpage.js): body H1s become H2s (the title is
 * the only H1), headings with no text are dropped, and every H2 with text starts a section that
 * the table of contents links to.
 */
export function blogSections(html: string | null | undefined): BlogSection[] {
  const body = (html ?? '')
    .replace(/<h1\b([^>]*)>/gi, '<h2$1>')
    .replace(/<\/h1>/gi, '</h2>')
    .replace(/<(h[1-6])\b[^>]*>([\s\S]*?)<\/\1>/gi, (match, _tag: string, inner: string) =>
      headingText(inner) ? match : '',
    );
  return body
    .split(/(?=<h2\b)/i)
    .filter((part) => part.trim())
    .map((part) => {
      const heading = /^<h2\b[^>]*>([\s\S]*?)<\/h2>/i.exec(part);
      return { title: heading ? headingText(heading[1] ?? '') : null, html: part };
    });
}

/** The table of contents: the titled sections, with their position in `blogSections`. */
export function blogToc(sections: readonly BlogSection[]): { index: number; text: string }[] {
  return sections.flatMap((section, index) =>
    section.title ? [{ index, text: section.title }] : [],
  );
}

const TEN_DAYS_MS = 10 * 24 * 60 * 60 * 1000;

/** The 10-day period the website's "Latest Property" rotation is in (getWeeklyProject). */
export function latestPropertyPeriod(now: number): number {
  return Math.floor(now / TEN_DAYS_MS);
}

/** Which residential project the sidebar shows: the period number modulo the project count. */
export function latestPropertyIndex(residentialCount: number, now: number): number | null {
  return residentialCount > 0 ? latestPropertyPeriod(now) % residentialCount : null;
}

/** A post's website URL, for sharing. */
export function blogWebUrl(webUrl: string, slug: string): string {
  return `${webUrl.replace(/\/$/, '')}/blog/${slug}`;
}
