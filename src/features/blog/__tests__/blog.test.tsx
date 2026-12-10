import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { Linking, Share } from 'react-native';

import blogDetail from '@/api/__fixtures__/blog-detail.json';
import blogPage from '@/api/__fixtures__/blog-page.json';
import projectListingPage from '@/api/__fixtures__/project-listing-page.json';
import { blogTitle } from '@/api/domain/blog';
import { getAllBlogSummaries, getBlogDetail, getBlogPage } from '@/api/endpoints/content';
import { getLatestProperty } from '@/api/endpoints/projects';
import { ApiError } from '@/api/errors';
import { blogDetailSchema, blogPageSchema } from '@/api/schemas/content';
import { projectListingPageSchema } from '@/api/schemas/project';
import {
  createTestQueryClient,
  fireEvent,
  renderWithProviders,
  screen,
  settleQueries,
  waitFor,
  within,
} from '@/test-utils/render';

import { BlogListScreen, SOCIAL_AFTER_POSTS } from '../BlogListScreen';
import { BlogPostScreen, readingProgress } from '../BlogPostScreen';

jest.mock('@/api/endpoints/content', () => ({
  ...jest.requireActual('@/api/endpoints/content'),
  getBlogPage: jest.fn(),
  getBlogDetail: jest.fn(),
  getAllBlogSummaries: jest.fn(),
}));
jest.mock('@/api/endpoints/projects', () => ({
  ...jest.requireActual('@/api/endpoints/projects'),
  getLatestProperty: jest.fn(),
}));
const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    replace: (...args: unknown[]) => mockReplace(...args),
    setParams: jest.fn(),
    back: jest.fn(),
    canGoBack: () => true,
  },
  useLocalSearchParams: () => ({}),
}));

const page = blogPageSchema.parse(blogPage);
const detail = blogDetailSchema.parse(blogDetail);
const project = projectListingPageSchema.parse(projectListingPage).projects[0]!;
const first = page.content[0]!;

let client: QueryClient;
const render = (ui: React.ReactElement) => {
  client = createTestQueryClient();
  return renderWithProviders(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
};

beforeEach(() => {
  mockPush.mockReset();
  mockReplace.mockReset();
  (getBlogPage as jest.Mock).mockReset().mockResolvedValue({ ...page, last: true });
  (getBlogDetail as jest.Mock).mockReset().mockResolvedValue(detail);
  (getAllBlogSummaries as jest.Mock).mockReset().mockResolvedValue(page.content);
  (getLatestProperty as jest.Mock).mockReset().mockResolvedValue(project);
});
afterEach(async () => {
  await settleQueries(client);
});

describe('blog list', () => {
  it('lists posts with author and date, and opens one', async () => {
    render(<BlogListScreen />);
    expect(await screen.findByText(blogTitle(first.blogTitle))).toBeOnTheScreen();
    expect(screen.getByText('Investor Education Blog')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('blog-card-0'));
    expect(mockPush).toHaveBeenCalledWith(`/blog/${first.slugUrl}`);
  });

  it('category tabs filter on the device; one summary request serves tabs and search', async () => {
    const tips = {
      ...first,
      slugUrl: 'tips-1',
      blogTitle: 'Checklist before buying',
      blogCategory: 'Home Buying Tips',
    };
    (getAllBlogSummaries as jest.Mock).mockResolvedValue([
      { ...first, blogCategory: 'Informative ' },
      { ...first, slugUrl: 'info-2', blogCategory: 'Informative' },
      tips,
    ]);
    render(<BlogListScreen />);
    const tab = await screen.findByRole('tab', { name: 'Home Buying Tips' });
    expect(screen.getByRole('tab', { name: 'All' }).props.accessibilityState).toEqual({
      selected: true,
    });
    fireEvent.press(tab);
    expect(await screen.findByText('1 article')).toBeOnTheScreen();
    expect(screen.getByText('Checklist before buying')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('blog-card-0'));
    expect(mockPush).toHaveBeenCalledWith('/blog/tips-1');
    fireEvent.press(screen.getByRole('tab', { name: 'All' }));
    expect(await screen.findByTestId('social-blog')).toBeOnTheScreen();
    expect(getAllBlogSummaries).toHaveBeenCalledTimes(1);
  });

  it('shows MPF’s social videos after the first posts, like the website’s page', async () => {
    const content = Array.from({ length: 5 }, (_, i) => ({ ...first, slugUrl: `post-${i}` }));
    (getBlogPage as jest.Mock).mockResolvedValue({ ...page, content, last: true });
    render(<BlogListScreen />);
    const social = await screen.findByTestId('social-blog');
    expect(screen.getByText('Social Feeds from MPF on Instagram')).toBeOnTheScreen();
    // Posts keep their own numbering around the social row
    expect(screen.getAllByTestId(/^blog-card-\d+$/)).toHaveLength(content.length);
    fireEvent.press(screen.getByTestId(`blog-card-${SOCIAL_AFTER_POSTS}`));
    expect(mockPush).toHaveBeenCalledWith(`/blog/post-${SOCIAL_AFTER_POSTS}`);
    fireEvent.press(within(social).getAllByRole('button')[0]!);
    expect(screen.getByTestId('video-player')).toBeOnTheScreen();
  });

  it('hides the social videos while searching', async () => {
    render(<BlogListScreen />);
    await screen.findByTestId('social-blog');
    fireEvent.changeText(screen.getByTestId('blog-search'), blogTitle(first.blogTitle));
    expect(await screen.findByText(/^\d+ articles?$/)).toBeOnTheScreen();
    expect(screen.queryByTestId('social-blog')).toBeNull();
  });

  it('shows the end of the list on the last page', async () => {
    render(<BlogListScreen />);
    expect(await screen.findByText('You’ve reached the end')).toBeOnTheScreen();
  });

  it('searches the summary list on the device from two letters', async () => {
    render(<BlogListScreen />);
    await screen.findByTestId('blog-card-0');
    fireEvent.changeText(screen.getByTestId('blog-search'), 'x');
    // One letter doesn't search: the list stays as it is
    await waitFor(() => expect(screen.queryByText(/^\d+ articles?$/)).toBeNull());
    const word = blogTitle(first.blogTitle).split(' ')[0]!;
    fireEvent.changeText(screen.getByTestId('blog-search'), word);
    expect(await screen.findByText(/^\d+ articles?$/)).toBeOnTheScreen();
    expect(getAllBlogSummaries).toHaveBeenCalledTimes(1);
    expect(screen.getByText(blogTitle(first.blogTitle))).toBeOnTheScreen();
  });

  it('says so when nothing matches', async () => {
    render(<BlogListScreen />);
    await screen.findByTestId('blog-card-0');
    fireEvent.changeText(screen.getByTestId('blog-search'), 'zzzzqqqq');
    expect(await screen.findByText('No articles found')).toBeOnTheScreen();
    expect(screen.getByText('Nothing matches “zzzzqqqq”. Try another word.')).toBeOnTheScreen();
  });

  it('shows an empty state when there are no posts', async () => {
    (getBlogPage as jest.Mock).mockResolvedValue({ ...page, content: [], last: true });
    render(<BlogListScreen />);
    expect(await screen.findByText('No articles yet')).toBeOnTheScreen();
  });

  it('shows an error with retry when the first page fails', async () => {
    (getBlogPage as jest.Mock).mockRejectedValueOnce(
      new ApiError({ kind: 'http', path: 'blog', message: 'boom', status: 500 }),
    );
    render(<BlogListScreen />);
    fireEvent.press(await screen.findByText('Try again'));
    expect(await screen.findByTestId('blog-card-0')).toBeOnTheScreen();
  });
});

describe('reading progress', () => {
  it('runs from the top of the page to the article’s last paragraph, not to the page end', () => {
    // Article ends 3000 dp down, the screen shows 800: full at 2200
    expect(readingProgress(0, 3000, 800)).toBe(0);
    expect(readingProgress(1100, 3000, 800)).toBe(0.5);
    expect(readingProgress(2200, 3000, 800)).toBe(1);
    // Related Blogs below the article: stays full
    expect(readingProgress(2900, 3000, 800)).toBe(1);
    // Overscroll at the top (iOS bounce)
    expect(readingProgress(-40, 3000, 800)).toBe(0);
  });

  it('a short article that fits on screen is read; before layout nothing is', () => {
    expect(readingProgress(0, 600, 800)).toBe(1);
    expect(readingProgress(0, 0, 0)).toBe(0);
  });

  it('the post shows the bar under the header', async () => {
    render(<BlogPostScreen slug={detail.slugUrl} />);
    await screen.findByTestId('blog-post-title');
    expect(screen.getByTestId('blog-progress', { includeHiddenElements: true })).toBeTruthy();
  });
});

describe('blog post', () => {
  it('shows title, author, date, contents, body, topics, related posts and latest property', async () => {
    render(<BlogPostScreen slug={detail.slugUrl} />);
    expect(await screen.findByTestId('blog-post-title')).toHaveTextContent(
      blogTitle(detail.blogTitle),
    );
    expect(
      screen.getByText(/^By Manav Raj Chopra · October 8, 2026 · \d+ min read$/),
    ).toBeOnTheScreen();
    expect(screen.getByText('Table of Contents')).toBeOnTheScreen();
    expect(screen.getByTestId('blog-toc-0')).toHaveTextContent(
      /Why Everyone's Suddenly Talking About Noida/,
    );
    expect(screen.getByText(/Noida isn't the sleepy Delhi suburb/)).toBeOnTheScreen();
    expect(screen.getByText('Topics')).toBeOnTheScreen();
    expect(await screen.findByText('Related Blogs')).toBeOnTheScreen();
    expect(await screen.findByText('Latest Property')).toBeOnTheScreen();
    expect(screen.getByText(project.projectName)).toBeOnTheScreen();
  });

  it('opens a related post and the lead form', async () => {
    render(<BlogPostScreen slug={detail.slugUrl} />);
    // The newest post is the one being read, so Related starts with the next one
    expect(page.content[0]!.slugUrl).toBe(detail.slugUrl);
    fireEvent.press(await screen.findByTestId('blog-related-0'));
    expect(mockPush).toHaveBeenCalledWith(`/blog/${page.content[1]!.slugUrl}`);
    fireEvent.press(screen.getByTestId('blog-enquire'));
    expect(mockPush).toHaveBeenCalledWith('/enquiry?source=blog');
  });

  it('shows an FAQ section as questions that open in place', async () => {
    (getBlogDetail as jest.Mock).mockResolvedValue({
      ...detail,
      blogDescription:
        '<h2>Overview</h2><p>Intro.</p><h2>Frequently asked questions</h2>' +
        '<h3>Which sector is best?</h3><p>It depends.</p><h3>Old or new?</h3><p>Old.</p>',
    });
    render(<BlogPostScreen slug={detail.slugUrl} />);
    const faq = await screen.findByTestId('blog-faq');
    expect(within(faq).getByText('Frequently asked questions')).toBeOnTheScreen();
    // The first answer is open, the rest open on tap
    expect(within(faq).getByText('It depends.')).toBeOnTheScreen();
    expect(within(faq).queryByText('Old.')).toBeNull();
    fireEvent.press(within(faq).getByRole('button', { name: 'Old or new?' }));
    expect(within(faq).getByText('Old.')).toBeOnTheScreen();
  });

  it('shares on WhatsApp from the end of the article', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    render(<BlogPostScreen slug={detail.slugUrl} />);
    fireEvent.press(await screen.findByTestId('blog-share-whatsapp'));
    await waitFor(() => expect(openURL).toHaveBeenCalled());
    const url = openURL.mock.calls[0]![0];
    expect(url.startsWith('https://wa.me/?text=')).toBe(true);
    expect(decodeURIComponent(url)).toContain(
      `https://www.mypropertyfact.in/blog/${detail.slugUrl}`,
    );
    openURL.mockRestore();
  });

  it('shares the website URL', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' });
    render(<BlogPostScreen slug={detail.slugUrl} />);
    fireEvent.press(await screen.findByLabelText('Share article'));
    await waitFor(() => expect(share).toHaveBeenCalled());
    expect(share.mock.calls[0]![0]).toMatchObject({
      url: `https://www.mypropertyfact.in/blog/${detail.slugUrl}`,
    });
    share.mockRestore();
  });

  it('shows not found for a missing post, with a way back to the list', async () => {
    (getBlogDetail as jest.Mock).mockRejectedValue(
      new ApiError({ kind: 'not-found', path: 'blog', message: 'gone', status: 404 }),
    );
    render(<BlogPostScreen slug="nope" />);
    expect(await screen.findByText('Article not available')).toBeOnTheScreen();
    fireEvent.press(screen.getByText('Browse all articles'));
    expect(mockReplace).toHaveBeenCalledWith('/blog');
  });

  it('shows an error with retry when loading fails', async () => {
    (getBlogDetail as jest.Mock).mockRejectedValueOnce(
      new ApiError({ kind: 'http', path: 'blog', message: 'boom', status: 500 }),
    );
    render(<BlogPostScreen slug={detail.slugUrl} />);
    fireEvent.press(await screen.findByText('Try again'));
    expect(await screen.findByTestId('blog-post-title')).toBeOnTheScreen();
  });

  it('still shows the article when related posts and latest property fail', async () => {
    (getBlogPage as jest.Mock).mockRejectedValue(
      new ApiError({ kind: 'http', path: 'blog', message: 'boom', status: 500 }),
    );
    (getLatestProperty as jest.Mock).mockRejectedValue(
      new ApiError({ kind: 'http', path: 'blog', message: 'boom', status: 500 }),
    );
    render(<BlogPostScreen slug={detail.slugUrl} />);
    expect(await screen.findByTestId('blog-post-title')).toBeOnTheScreen();
    expect(screen.queryByText('Related Blogs')).toBeNull();
    expect(screen.queryByText('Latest Property')).toBeNull();
  });
});
