import blogDetail from '../../__fixtures__/blog-detail.json';
import blogPage from '../../__fixtures__/blog-page.json';
import { blogDetailSchema, blogPageSchema } from '../../schemas/content';
import {
  blogAuthor,
  blogCategories,
  blogCategory,
  blogFaq,
  blogReadMinutes,
  blogsInCategory,
  blogExcerpt,
  blogKeywords,
  blogSections,
  blogTitle,
  blogToc,
  blogWebUrl,
  formatBlogDate,
  latestPropertyIndex,
  latestPropertyPeriod,
  searchBlogs,
} from '../blog';

const posts = blogPageSchema.parse(blogPage).content;
const detail = blogDetailSchema.parse(blogDetail);

describe('blog cards', () => {
  it('replaces non-breaking spaces in titles', () => {
    expect(blogTitle('Hidden Costs of Buying ')).toBe('Hidden Costs of Buying');
  });

  it('falls back to the website’s author names', () => {
    expect(blogAuthor({ authorName: ' Manav Raj Chopra ' }, 'Admin')).toBe('Manav Raj Chopra');
    expect(blogAuthor({ authorName: '  ' }, 'Admin')).toBe('Admin');
    expect(blogAuthor({ authorName: null }, 'My Property Fact')).toBe('My Property Fact');
  });

  it('cuts the excerpt at 35 words and always ends with " ..."', () => {
    const long = Array.from({ length: 50 }, (_, i) => `w${i}`).join(' ');
    expect(blogExcerpt(long)).toBe(
      `${Array.from({ length: 35 }, (_, i) => `w${i}`).join(' ')} ...`,
    );
    expect(blogExcerpt('Short one')).toBe('Short one ...');
    expect(blogExcerpt(null)).toBe('');
  });

  it('formats dates as the website does, without shifting the day by time zone', () => {
    expect(formatBlogDate('2026-10-08T16:26:12.954051', 'medium')).toBe('Oct 8, 2026');
    expect(formatBlogDate('2026-10-08T23:59:59', 'long')).toBe('October 8, 2026');
    expect(formatBlogDate('2025-01-31T00:00:00', 'medium')).toBe('Jan 31, 2025');
    expect(formatBlogDate(null, 'long')).toBe('');
    expect(formatBlogDate('not a date', 'long')).toBe('');
  });

  it('builds the share URL', () => {
    expect(blogWebUrl('https://www.mypropertyfact.in/', 'my-post')).toBe(
      'https://www.mypropertyfact.in/blog/my-post',
    );
  });
});

describe('blog search (website rule)', () => {
  const first = posts[0]!;

  it('needs two characters', () => {
    expect(searchBlogs(posts, '')).toEqual([]);
    expect(searchBlogs(posts, ' a ')).toEqual([]);
  });

  it('matches the title or the meta description, ignoring case, in the API’s order', () => {
    const word = first.blogTitle.trim().split(/\s+/)[0]!;
    const found = searchBlogs(posts, word.toUpperCase());
    expect(found[0]).toBe(first);
    const withDescription = [
      { ...first, slugUrl: 'a', blogTitle: 'Alpha', blogMetaDescription: 'About Jewar airport' },
      { ...first, slugUrl: 'b', blogTitle: 'Jewar guide', blogMetaDescription: null },
      { ...first, slugUrl: 'c', blogTitle: 'Other', blogMetaDescription: 'Nothing' },
    ];
    expect(searchBlogs(withDescription, 'jewar').map((blog) => blog.slugUrl)).toEqual(['a', 'b']);
  });

  it('returns nothing when nothing matches', () => {
    expect(searchBlogs(posts, 'zzzzqqqq')).toEqual([]);
  });
});

describe('blog post body', () => {
  it('drops empty headings, turns H1 into H2 and starts a section at every H2', () => {
    const sections = blogSections(
      '<h1><a id="x"></a></h1><p>Intro</p><h1>Big &amp; bold</h1><p>One</p>' +
        '<h2><strong>Second&nbsp;part</strong></h2><p>Two</p><h3>Sub</h3><p>Three</p>',
    );
    expect(sections.map((section) => section.title)).toEqual([null, 'Big & bold', 'Second part']);
    expect(sections[0]!.html).toBe('<p>Intro</p>');
    expect(sections[1]!.html).toBe('<h2>Big &amp; bold</h2><p>One</p>');
    expect(sections[2]!.html).toContain('<h3>Sub</h3>');
    expect(sections.map((section) => section.html).join('')).not.toContain('<h1');
  });

  it('builds the table of contents from the titled sections', () => {
    const sections = blogSections(detail.blogDescription);
    const toc = blogToc(sections);
    expect(sections[0]!.title).toBeNull();
    expect(toc.length).toBeGreaterThan(0);
    expect(toc[0]).toEqual({ index: 1, text: "Why Everyone's Suddenly Talking About Noida" });
  });

  it('handles a missing body', () => {
    expect(blogSections(null)).toEqual([]);
    expect(blogToc([])).toEqual([]);
  });

  it('splits keywords on commas', () => {
    expect(blogKeywords(' a, b ,, c ')).toEqual(['a', 'b', 'c']);
    expect(blogKeywords(null)).toEqual([]);
    expect(blogKeywords(detail.blogKeywords).length).toBeGreaterThan(1);
  });
});

describe('Latest Property rotation (getWeeklyProject)', () => {
  const TEN_DAYS = 10 * 24 * 60 * 60 * 1000;

  it('changes every 10 days and wraps around the residential count', () => {
    expect(latestPropertyPeriod(TEN_DAYS * 7 + 5)).toBe(7);
    expect(latestPropertyIndex(5, TEN_DAYS * 7)).toBe(2);
    expect(latestPropertyIndex(5, TEN_DAYS * 8 - 1)).toBe(2);
    expect(latestPropertyIndex(5, TEN_DAYS * 8)).toBe(3);
  });

  it('has no pick when there are no residential projects', () => {
    expect(latestPropertyIndex(0, TEN_DAYS)).toBeNull();
  });
});

describe('blog categories (list tabs)', () => {
  const post = (blogCategory: string | null, slugUrl = 'p') => ({
    ...posts[0]!,
    slugUrl,
    blogCategory,
    blogFaq,
    blogReadMinutes,
  });

  it('cleans the API’s spacing: "Informative " → Informative; blank is none', () => {
    expect(blogCategory(post('Informative '))).toBe('Informative');
    expect(blogCategory(post('  Home   Buying Tips'))).toBe('Home Buying Tips');
    expect(blogCategory(post('  '))).toBeUndefined();
    expect(blogCategory(post(null))).toBeUndefined();
  });

  it('lists categories most posts first, merging spelling variants', () => {
    const list = [
      post('Informative '),
      post('Informative'),
      post('informative'),
      post('Government Policies'),
      post('Home Buying Tips'),
      post('Home Buying Tips'),
      post(null),
    ];
    expect(blogCategories(list)).toEqual([
      { name: 'Informative', count: 3 },
      { name: 'Home Buying Tips', count: 2 },
      { name: 'Government Policies', count: 1 },
    ]);
  });

  it('filters one category, keeping the API’s order', () => {
    const list = [
      post('Informative ', 'a'),
      post('Home Buying Tips', 'b'),
      post('informative', 'c'),
    ];
    expect(blogsInCategory(list, 'Informative').map((b) => b.slugUrl)).toEqual(['a', 'c']);
  });
});

describe('blogFaq', () => {
  // As the CMS writes it (live post best-sectors-in-gurugram-to-buy-3-bhk-flat)
  const faqHtml =
    '<h2><a id="_u"></a>Frequently asked questions</h2>' +
    '<h3><a id="_d"></a>Which is the best sector in Gurgaon?</h3><p>It depends.</p><p>More.</p>' +
    '<h3>Old or new Gurgaon?</h3><ul><li>Old</li></ul>';

  it('splits the FAQ section into questions and their answers', () => {
    const [section] = blogSections(faqHtml);
    expect(blogFaq(section!)).toEqual({
      title: 'Frequently asked questions',
      introHtml: '',
      items: [
        {
          question: 'Which is the best sector in Gurgaon?',
          answerHtml: '<p>It depends.</p><p>More.</p>',
        },
        { question: 'Old or new Gurgaon?', answerHtml: '<ul><li>Old</li></ul>' },
      ],
    });
  });

  it('also "FAQs"; keeps text before the first question', () => {
    const [section] = blogSections('<h2>FAQs</h2><p>Quick answers.</p><h3>Q?</h3><p>A.</p>');
    expect(blogFaq(section!)).toMatchObject({
      introHtml: '<p>Quick answers.</p>',
      items: [{ question: 'Q?' }],
    });
  });

  it('other sections, and an FAQ heading without questions, stay ordinary text', () => {
    const [plain] = blogSections('<h2>Best sectors</h2><h3>Sector 56</h3><p>Schools.</p>');
    expect(blogFaq(plain!)).toBeNull();
    const [empty] = blogSections('<h2>Frequently asked questions</h2><p>None yet.</p>');
    expect(blogFaq(empty!)).toBeNull();
  });
});

describe('blogReadMinutes', () => {
  it('counts words at 200 a minute, at least one minute', () => {
    expect(blogReadMinutes(`<p>${'word '.repeat(1000)}</p>`)).toBe(5);
    expect(blogReadMinutes('<p>Short.</p>')).toBe(1);
    expect(blogReadMinutes(null)).toBe(1);
  });
});
