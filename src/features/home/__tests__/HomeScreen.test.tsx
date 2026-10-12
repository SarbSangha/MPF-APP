import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';

import projectListingPage from '@/api/__fixtures__/project-listing-page.json';
import testimonials from '@/api/__fixtures__/testimonials.json';
import { getBuilderDetail, getTestimonials } from '@/api/endpoints/catalog';
import { getProjectListing } from '@/api/endpoints/projects';
import { ApiError } from '@/api/errors';
import { projectListingPageSchema } from '@/api/schemas/project';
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
const mockPush = jest.fn();
jest.mock('expo-router', () => ({ router: { push: (href: string) => mockPush(href) } }));

const page = projectListingPageSchema.parse(projectListingPage);
const listing = getProjectListing as jest.Mock;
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
