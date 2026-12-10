import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';

import blogPage from '@/api/__fixtures__/blog-page.json';
import projectListingPage from '@/api/__fixtures__/project-listing-page.json';
import { getBuilderDetail, getTestimonials } from '@/api/endpoints/catalog';
import { getBlogPage } from '@/api/endpoints/content';
import { getProjectListing } from '@/api/endpoints/projects';
import { ApiError } from '@/api/errors';
import { blogPageSchema } from '@/api/schemas/content';
import { projectListingPageSchema } from '@/api/schemas/project';
import { FEATURES } from '@/config/features';
import { SHORTS, SOCIAL_VIDEOS } from '@/config/social';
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
jest.mock('@/lib/links', () => ({ openLink: jest.fn() }));
const { openLink } = jest.requireMock<{ openLink: jest.Mock }>('@/lib/links');
jest.mock('expo-router', () => ({
  router: { push: (href: string) => mockPush(href) },
  useFocusEffect: () => {},
}));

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
  (getTestimonials as jest.Mock).mockClear();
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

    expect(
      await screen.findByRole('header', { name: 'My Property Fact’s Top Picks' }),
    ).toBeOnTheScreen();
    expect(screen.getByText('Top developers')).toBeOnTheScreen();
    expect(screen.getByText('Confident Home Purchase Guidance')).toBeOnTheScreen();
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
    // The website's spotlight: kicker, its hand-written tagline and highlights, a counter
    const picks = within(screen.getByTestId('home-top-picks'));
    expect(picks.getByText('Featured pick')).toBeOnTheScreen();
    expect(picks.getByText('Elevated living across 7 iconic towers')).toBeOnTheScreen();
    expect(picks.getByText('Grade-A Office Floors')).toBeOnTheScreen();
    expect(picks.getByText('Dec 2027*')).toBeOnTheScreen();
    expect(picks.getByLabelText('Top pick 1 of 2')).toBeOnTheScreen();
    // The arrows go round: back from the first is the last
    fireEvent.press(picks.getByRole('button', { name: 'Show previous top pick' }));
    expect(picks.getByLabelText('Top pick 2 of 2')).toBeOnTheScreen();
    fireEvent.press(picks.getByRole('button', { name: 'Show next top pick' }));
    expect(picks.getByLabelText('Top pick 1 of 2')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('top-pick-exotica-132'));
    expect(mockPush).toHaveBeenLastCalledWith('/project/exotica-132');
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

  it('MPF Shorts: the videos then the Vastu reels; a tile opens the feed at that short', async () => {
    listing.mockResolvedValue(page);
    await renderHome();
    const section = within(screen.getByTestId('home-shorts'));
    expect(section.getByText('MPF Shorts')).toBeOnTheScreen();
    expect(section.getAllByRole('button', { name: /./ }).length).toBeGreaterThanOrEqual(
      SHORTS.length,
    );
    // Nothing plays on Home: no player until the feed opens
    expect(screen.queryByTestId('video-player')).toBeNull();

    fireEvent.press(section.getByRole('button', { name: SOCIAL_VIDEOS[0]!.caption }));
    expect(mockPush).toHaveBeenLastCalledWith(`/shorts?start=${SOCIAL_VIDEOS[0]!.id}`);
    const reel = SHORTS.find((short) => short.kind === 'instagram')!;
    fireEvent.press(section.getAllByRole('button', { name: reel.caption })[0]!);
    expect(mockPush).toHaveBeenLastCalledWith(`/shorts?start=${reel.id}`);
    fireEvent.press(section.getByRole('link', { name: 'View all MPF Shorts' }));
    expect(mockPush).toHaveBeenLastCalledWith('/shorts');
  });

  it('header: "Post Property FREE" opens Post Property; hidden where the feature is off', async () => {
    listing.mockResolvedValue(page);
    await renderHome();
    fireEvent.press(screen.getByRole('button', { name: 'Post your property for free' }));
    expect(mockPush).toHaveBeenLastCalledWith('/post-property');
    expect(screen.getByText('FREE')).toBeOnTheScreen();
  });

  it('header: no Post Property button in the store scope (Post Property switched off)', async () => {
    FEATURES.postProperty = false;
    listing.mockResolvedValue(page);
    await renderHome();
    expect(screen.queryByTestId('home-post-property')).toBeNull();
    FEATURES.postProperty = true;
  });

  it('tools: a Tools quick link and a section with Locate Score and the calculators', async () => {
    listing.mockResolvedValue(page);
    await renderHome();
    fireEvent.press(
      within(screen.getByTestId('home-quick-links')).getByRole('link', { name: 'Tools' }),
    );
    expect(mockPush).toHaveBeenLastCalledWith('/tools');
    const tools = within(screen.getByTestId('home-tools'));
    expect(tools.getByText('Tools & calculators')).toBeOnTheScreen();
    fireEvent.press(tools.getByTestId('home-tool-locate-score'));
    expect(mockPush).toHaveBeenLastCalledWith('/locate-score');
    fireEvent.press(tools.getByTestId('home-tool-emi'));
    expect(mockPush).toHaveBeenLastCalledWith('/calculator');
  });

  it('cities: the website’s moving city strip; a city opens its page', async () => {
    listing.mockResolvedValue(page);
    await renderHome();
    const cities = within(screen.getByTestId('home-cities'));
    expect(
      cities.getByText('Find your dream property in the city you’re searching in'),
    ).toBeOnTheScreen();
    fireEvent.press(cities.getByRole('link', { name: 'Properties in Hyderabad' }));
    expect(mockPush).toHaveBeenLastCalledWith('/city/hyderabad');
    expect(cities.getByRole('button', { name: 'Pause scrolling cities' })).toBeOnTheScreen();
  });

  it('client stories: the website’s nine, with heading, who, where and five stars', async () => {
    listing.mockResolvedValue(page);
    await renderHome();
    const stories = within(screen.getByTestId('home-testimonials'));
    expect(stories.getByText('Informed, High-Yield Investment Choices')).toBeOnTheScreen();
    expect(stories.getByText(/Their consultation helped me make informed/)).toBeOnTheScreen();
    expect(stories.getByText('Aastha Greens')).toBeOnTheScreen();
    expect(stories.getAllByLabelText('Rated 5 out of 5 stars')).toHaveLength(9);
    // Swiped by hand, no end: drawn three times to loop, read once, nothing moves by itself
    expect(stories.getAllByText('Aastha Greens', { includeHiddenElements: true })).toHaveLength(3);
    expect(stories.queryByRole('button', { name: /scrolling/ })).toBeNull();
    // The website no longer shows the testimonials API, so the app doesn't ask for it
    expect(getTestimonials).not.toHaveBeenCalled();
  });

  it('footer: the website’s social links, disclaimer and copyright', async () => {
    listing.mockResolvedValue(page);
    await renderHome();
    const footer = within(screen.getByTestId('home-footer'));
    fireEvent.press(footer.getByRole('link', { name: 'My Property Fact on LinkedIn' }));
    expect(openLink).toHaveBeenCalledWith('https://www.linkedin.com/company/my-property-fact/');
    expect(footer.getAllByRole('link')).toHaveLength(5);
    expect(footer.getByText(/for informative purposes only/)).toBeOnTheScreen();
    expect(
      footer.getByText(`© ${new Date().getFullYear()} – mypropertyfact. All rights reserved.`),
    ).toBeOnTheScreen();
  });

  it('hero: the website headline for the chosen city', async () => {
    listing.mockResolvedValue(page);
    act(() => useCityStore.getState().setCity('noida'));
    await renderHome();
    expect(screen.getByText('Find your perfect property in Noida')).toBeOnTheScreen();
    act(() => useCityStore.getState().setCity(null));
  });

  it('hero search card opens the Search tab', async () => {
    listing.mockResolvedValue(page);
    await renderHome();
    fireEvent.press(screen.getByRole('search', { name: 'Search project, builder or locality' }));
    expect(mockPush).toHaveBeenLastCalledWith('/search');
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
    fireEvent.press(within(section).getByRole('link', { name: /^ACE Hanei\. Sector 12\./ }));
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
