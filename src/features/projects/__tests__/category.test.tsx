import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';

import projectListingPage from '@/api/__fixtures__/project-listing-page.json';
import { getListingPageContent, getListingPageFaqs } from '@/api/endpoints/content';
import { getProjectListing } from '@/api/endpoints/projects';
import { ApiError } from '@/api/errors';
import { projectListingPageSchema } from '@/api/schemas/project';
import { analytics } from '@/lib/analytics';
import {
  createTestQueryClient,
  fireEvent,
  renderWithProviders,
  screen,
  waitFor,
  settleQueries,
} from '@/test-utils/render';

import { CategoryListingScreen, type ListingCategory } from '../CategoryListingScreen';

jest.mock('@/api/endpoints/projects', () => ({
  ...jest.requireActual('@/api/endpoints/projects'),
  getProjectListing: jest.fn(),
}));
jest.mock('@/api/endpoints/content', () => ({
  ...jest.requireActual('@/api/endpoints/content'),
  getListingPageContent: jest.fn(),
  getListingPageFaqs: jest.fn(),
}));
jest.mock('expo-router', () => ({
  router: { setParams: jest.fn(), push: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({}),
}));

const getListing = getProjectListing as jest.Mock;
const getContent = getListingPageContent as jest.Mock;
const getFaqs = getListingPageFaqs as jest.Mock;
const page = projectListingPageSchema.parse(projectListingPage);

let client: QueryClient;
function renderCategory(category: ListingCategory) {
  client = createTestQueryClient();
  return renderWithProviders(
    <QueryClientProvider client={client}>
      <CategoryListingScreen category={category} />
    </QueryClientProvider>,
  );
}
const settle = () => settleQueries(client);

beforeEach(() => {
  getListing.mockReset().mockResolvedValue({ ...page, total: 708, totalPages: 1 });
  getContent.mockReset().mockResolvedValue({});
  getFaqs
    .mockReset()
    .mockRejectedValue(new ApiError({ kind: 'http', status: 400, path: 'f', message: 'bad' }));
});

afterEach(async () => {
  if (client) await settleQueries(client);
});

describe('category listings', () => {
  it.each([
    ['residential', 'Residential projects', { tab: 'residential' }],
    ['commercial', 'Commercial projects', { tab: 'commercial' }],
    ['new-launches', 'New launches', { quick: 'new' }],
    ['plots', 'Plots & land', { tab: 'residential', bhkType: 'Plots' }],
  ] as const)('%s: title, preset and analytics list name', async (category, title, query) => {
    const track = jest.spyOn(analytics, 'track');
    renderCategory(category);
    expect(screen.getByText(title)).toBeOnTheScreen();
    expect(await screen.findByText('708 projects')).toBeOnTheScreen();
    expect(getListing.mock.calls[0]?.[0]).toMatchObject(query);
    expect(getContent).toHaveBeenCalledWith(`projects/${category}`, expect.anything());
    expect(track).toHaveBeenCalledWith({
      name: 'view_item_list',
      params: { listName: `projects_${category}`, city: undefined, resultCount: 708 },
    });
    await settle();
  });

  it('shows the website heading; the admin heading and intro win when set', async () => {
    renderCategory('residential');
    expect(
      screen.getByRole('header', {
        name: 'Explore Top Residential Properties in India with Luxury Apartments, & Amenities',
      }),
    ).toBeOnTheScreen();
    await settle();

    getContent.mockResolvedValue({
      heading: 'Homes for every budget',
      intro: 'Verified projects.',
    });
    renderCategory('commercial');
    expect(await screen.findByRole('header', { name: 'Homes for every budget' })).toBeOnTheScreen();
    expect(screen.getByText('Verified projects.')).toBeOnTheScreen();
    await settle();
  });

  it('category-specific empty state', async () => {
    getListing.mockResolvedValue({ ...page, total: 0, totalPages: 0, projects: [] });
    renderCategory('commercial');
    expect(await screen.findByText('No commercial projects match')).toBeOnTheScreen();
    await settle();
  });

  it('SEO content and FAQs after the last result, FAQs open in place', async () => {
    getContent.mockResolvedValue({ content: '<p>Why buy <strong>plots</strong></p>' });
    getFaqs.mockResolvedValue([
      { id: 1, question: 'Are plots RERA approved?', answer: '<p>Yes.</p>' },
    ]);
    renderCategory('plots');
    expect(await screen.findByText('Frequently asked questions')).toBeOnTheScreen();
    expect(screen.getByText('plots')).toBeOnTheScreen();
    expect(screen.queryByText('Yes.')).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Are plots RERA approved?' }));
    expect(screen.getByText('Yes.')).toBeOnTheScreen();
    await settle();
  });

  it('no heading, intro or SEO block on All projects', async () => {
    renderCategory('all');
    await screen.findByText('708 projects');
    expect(screen.queryByTestId('listing-intro')).toBeNull();
    expect(getContent).not.toHaveBeenCalled();
    await settle();
  });
});
