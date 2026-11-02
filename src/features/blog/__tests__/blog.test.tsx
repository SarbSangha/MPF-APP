import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { Share } from 'react-native';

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
import { BlogPostScreen } from '../BlogPostScreen';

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
    expect(getAllBlogSummaries).not.toHaveBeenCalled();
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
    await waitFor(() => expect(getAllBlogSummaries).not.toHaveBeenCalled());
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

describe('blog post', () => {
  it('shows title, author, date, contents, body, topics, related posts and latest property', async () => {
    render(<BlogPostScreen slug={detail.slugUrl} />);
    expect(await screen.findByTestId('blog-post-title')).toHaveTextContent(
      blogTitle(detail.blogTitle),
    );
    expect(screen.getByText('By Manav Raj Chopra · October 8, 2026')).toBeOnTheScreen();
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
    // The newest post is the one being read: pressing it stays here
    fireEvent.press(await screen.findByTestId('blog-related-0'));
    expect(mockPush).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId('blog-related-1'));
    expect(mockPush).toHaveBeenCalledWith(`/blog/${page.content[1]!.slugUrl}`);
    fireEvent.press(screen.getByTestId('blog-enquire'));
    expect(mockPush).toHaveBeenCalledWith('/enquiry?source=blog');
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
