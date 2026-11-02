import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';

import blogPage from '@/api/__fixtures__/blog-page.json';
import projectListingPage from '@/api/__fixtures__/project-listing-page.json';
import testimonials from '@/api/__fixtures__/testimonials.json';
import { getBuilderDetail, getTestimonials } from '@/api/endpoints/catalog';
import { getBlogPage } from '@/api/endpoints/content';
import { getProjectListing } from '@/api/endpoints/projects';
import { ApiError } from '@/api/errors';
import { blogPageSchema } from '@/api/schemas/content';
import { projectListingPageSchema } from '@/api/schemas/project';
import { SOCIAL_VIDEOS } from '@/config/social';
import { analytics } from '@/lib/analytics';
import { useCityStore } from '@/stores/city-store';
import { useRecentViewedStore } from '@/stores/recent-viewed-store';
import {
  act,
  fireEvent,
  renderWithProviders,
  screen,
  within,
  createTestQueryClient,
  settleQueries,
} from '@/test-utils/render';

import { HomeScreen } from '../HomeScreen';

jest.mock('@/api/endpoints/projects', () => ({
  ...jest.requireActual('@/api/endpoints/projects'),
  getProjectListing: jest.fn(),
}));
jest.mock('@/api/endpoints/catalog', () => ({
  ...jest.requireActual('@/api/endpoints/catalog'),
  getTestimonials: jest.fn(),
  getBuilderDetail: jest.fn(),
}));
jest.mock('@/api/endpoints/content', () => ({
  ...jest.requireActual('@/api/endpoints/content'),
  getBlogPage: jest.fn(),
}));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({ router: { push: (href: string) => mockPush(href) } }));

const page = projectListingPageSchema.parse(projectListingPage);
const listing = getProjectListing as jest.Mock;
const blogs = blogPageSchema.parse(blogPage);
const network = new ApiError({ kind: 'network', path: 'p', message: 'offline' });

let client: QueryClient;

async function renderHome() {
  client = createTestQueryClient();
  const result = renderWithProviders(
    <QueryClientProvider client={client}>
      <HomeScreen />
    </QueryClientProvider>,
  );
  // Every section loads in the background; settle them inside the test (no updates after it)
  await settleQueries(client);
  return result;
}

beforeEach(() => {
  mockPush.mockReset();
  useCityStore.setState({ citySlug: null });
  useRecentViewedStore.setState({ projects: [] });
  listing.mockReset();
  (getTestimonials as jest.Mock).mockResolvedValue(testimonials);
  (getBuilderDetail as jest.Mock).mockResolvedValue({ projectList: [] });
  (getBlogPage as jest.Mock).mockReset().mockResolvedValue(blogs);
});

// Sections start follow-up requests (top picks fall back to a builder); let them finish in the test
afterEach(async () => {
  if (client) await settleQueries(client);
});

describe('HomeScreen', () => {
  it('a failing section shows its own error; the rest of Home still renders', async () => {
    // Featured launches fail; top picks resolve (slug pin returns the pinned project)
    listing.mockImplementation(async (params: { quick?: string; slug?: string }) => {
      if (params.quick === 'new') throw network;
      return {
        ...page,
        projects: [
          { ...page.projects[0]!, id: (params.slug ?? 'x').length, slugURL: params.slug ?? 'x' },
        ],
      };
    });
    await renderHome();

    const featured = await screen.findByTestId('home-featured');
    expect(await within(featured).findByText(/No internet connection/)).toBeOnTheScreen();
    expect(within(featured).getByRole('button', { name: 'Try again' })).toBeOnTheScreen();

    expect(await screen.findByText('Top picks')).toBeOnTheScreen();
    expect(screen.getByText('Top developers')).toBeOnTheScreen();
    expect(await screen.findByText(testimonials[0]!.clientName)).toBeOnTheScreen();
    expect(screen.getByText('Talk to a property expert')).toBeOnTheScreen();
  });

  it('featured launches follow the chosen city', async () => {
    useCityStore.setState({ citySlug: 'noida' });
    listing.mockResolvedValue(page);
    await renderHome();
    expect(await screen.findByText('New launches in Noida')).toBeOnTheScreen();
    expect(listing).toHaveBeenCalledWith(
      expect.objectContaining({ quick: 'new', city: 'noida' }),
      expect.anything(),
    );
  });

  it('shows the pinned top picks in order', async () => {
    listing.mockImplementation(async (params: { slug?: string; quick?: string }) => ({
      ...page,
      projects: params.slug
        ? [
            {
              ...page.projects[0]!,
              id: params.slug.length,
              slugURL: params.slug,
              projectName: `Pick ${params.slug}`,
            },
          ]
        : [],
    }));
    await renderHome();
    expect(await screen.findByText('Pick eldeco-7-peaks-residences')).toBeOnTheScreen();
    expect(screen.getByText('Pick exotica-132')).toBeOnTheScreen();
  });

  it('quick links open the listing with the chosen city', async () => {
    useCityStore.setState({ citySlug: 'noida' });
    listing.mockResolvedValue(page);
    await renderHome();
    fireEvent.press(screen.getByRole('link', { name: 'Commercial' }));
    expect(mockPush).toHaveBeenCalledWith('/projects/commercial?city=noida');
  });

  it('the Blog quick link opens the blog (no city filter)', async () => {
    useCityStore.setState({ citySlug: 'noida' });
    listing.mockResolvedValue(page);
    await renderHome();
    const links = within(screen.getByTestId('home-quick-links'));
    fireEvent.press(links.getByRole('link', { name: 'Blog' }));
    expect(mockPush).toHaveBeenCalledWith('/blog');
  });

  it('social videos: the website’s reels; a tap opens the player and is tracked', async () => {
    const track = jest.spyOn(analytics, 'track');
    listing.mockResolvedValue(page);
    await renderHome();
    const section = within(screen.getByTestId('home-social'));
    expect(section.getByText('Social Feeds from MPF on Instagram')).toBeOnTheScreen();
    expect(screen.queryByTestId('video-player')).toBeNull();

    const eden = SOCIAL_VIDEOS[0]!;
    fireEvent.press(section.getByRole('button', { name: eden.caption }));
    expect(track).toHaveBeenCalledWith({
      name: 'video_start',
      params: { videoId: eden.id, source: 'home' },
    });
    expect(screen.getByTestId('video-player')).toBeOnTheScreen();
    fireEvent.press(screen.getByRole('button', { name: 'Close video' }));
    expect(screen.queryByTestId('video-player')).toBeNull();
    track.mockRestore();
  });

  it('the search bar opens the Search tab', async () => {
    listing.mockResolvedValue(page);
    await renderHome();
    fireEvent.press(
      screen.getByRole('search', { name: 'Search project, builder, locality or city' }),
    );
    expect(mockPush).toHaveBeenCalledWith('/search');
  });

  it('recently viewed: hidden when empty, lists the last projects, opens one, clears', async () => {
    listing.mockResolvedValue(page);
    await renderHome();
    expect(screen.queryByTestId('home-recently-viewed')).toBeNull();

    act(() => {
      useRecentViewedStore.getState().add({
        slug: 'ace-hanei',
        name: 'ACE Hanei',
        image: null,
        locality: 'Sector 12',
        price: '1.88',
      });
    });
    const section = await screen.findByTestId('home-recently-viewed');
    fireEvent.press(within(section).getByRole('link', { name: 'ACE Hanei, Sector 12' }));
    expect(mockPush).toHaveBeenCalledWith('/project/ace-hanei');
    fireEvent.press(within(section).getByRole('button', { name: 'Clear recently viewed' }));
    expect(screen.queryByTestId('home-recently-viewed')).toBeNull();
  });

  it('latest articles: the newest posts, opening a post and the blog', async () => {
    listing.mockResolvedValue(page);
    await renderHome();
    expect(getBlogPage).toHaveBeenCalledWith({ page: 0, size: 3 }, expect.anything());
    const section = within(screen.getByTestId('home-articles'));
    expect(section.getByText('Latest articles')).toBeOnTheScreen();
    fireEvent.press(section.getByTestId('home-article-0'));
    expect(mockPush).toHaveBeenCalledWith(`/blog/${blogs.content[0]!.slugUrl}`);
    fireEvent.press(section.getByRole('link', { name: 'View all Latest articles' }));
    expect(mockPush).toHaveBeenCalledWith('/blog');
  });

  it('latest articles hide when there are none', async () => {
    listing.mockResolvedValue(page);
    (getBlogPage as jest.Mock).mockResolvedValue({ ...blogs, content: [] });
    await renderHome();
    expect(screen.queryByTestId('home-articles')).toBeNull();
  });

  it('the city picker changes the city', async () => {
    listing.mockResolvedValue(page);
    await renderHome();
    fireEvent.press(screen.getByRole('button', { name: 'City: All cities. Change city' }));
    fireEvent.press(screen.getByRole('radio', { name: 'Gurugram, Haryana' }));
    expect(useCityStore.getState().citySlug).toBe('gurugram');
    // The new city starts new requests; let them finish inside the test
    await settleQueries(client);
  });
});
