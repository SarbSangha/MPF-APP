import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';

import projectListingPage from '@/api/__fixtures__/project-listing-page.json';
import { getListingPageContent, getListingPageFaqs } from '@/api/endpoints/content';
import { getProjectListing } from '@/api/endpoints/projects';
import { projectListingPageSchema } from '@/api/schemas/project';
import SeoListingRoute from '@/app/listing/[slug]';
import {
  createTestQueryClient,
  renderWithProviders,
  screen,
  settleQueries,
} from '@/test-utils/render';

jest.mock('@/api/endpoints/projects', () => ({
  ...jest.requireActual('@/api/endpoints/projects'),
  getProjectListing: jest.fn(),
}));
jest.mock('@/api/endpoints/content', () => ({
  ...jest.requireActual('@/api/endpoints/content'),
  getListingPageContent: jest.fn(),
  getListingPageFaqs: jest.fn(),
}));
const mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  router: {
    setParams: jest.fn(),
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  },
  useLocalSearchParams: () => mockParams,
}));

const page = projectListingPageSchema.parse(projectListingPage);
let client: QueryClient;
function renderSeo(slug: string) {
  mockParams.slug = slug;
  client = createTestQueryClient();
  return renderWithProviders(
    <QueryClientProvider client={client}>
      <SeoListingRoute />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  (getProjectListing as jest.Mock)
    .mockReset()
    .mockResolvedValue({ ...page, total: 6, totalPages: 1 });
  (getListingPageContent as jest.Mock).mockReset().mockResolvedValue({});
  (getListingPageFaqs as jest.Mock).mockReset().mockResolvedValue([]);
});

afterEach(async () => {
  if (client) await settleQueries(client);
});

describe('SEO listing pages', () => {
  it('title, preset locked to the city, and the slug’s SEO content', async () => {
    renderSeo('3-bhk-new-projects-in-noida');
    expect(screen.getByText('3 BHK New Projects in Noida')).toBeOnTheScreen();
    expect(await screen.findByText('6 projects')).toBeOnTheScreen();
    expect((getProjectListing as jest.Mock).mock.calls[0]?.[0]).toMatchObject({
      city: 'noida',
      bhkType: '3 BHK',
      quick: 'new',
    });
    expect(screen.queryByRole('button', { name: 'Remove filter Noida' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Remove filter 3 BHK' })).toBeOnTheScreen();
    expect(getListingPageContent).toHaveBeenCalledWith(
      '3-bhk-new-projects-in-noida',
      expect.anything(),
    );
    await settleQueries(client);
  });

  it.each(['penthouse-in-noida', '3-bhk-flats-in-noida', '3-bhk-commercial-in-noida'])(
    '%s (404 on the website) is not found',
    (slug) => {
      renderSeo(slug);
      expect(screen.getByText('This listing page doesn’t exist.')).toBeOnTheScreen();
      expect(getProjectListing).not.toHaveBeenCalled();
    },
  );
});
