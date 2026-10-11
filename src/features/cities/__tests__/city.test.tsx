import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';

import cityDetail from '@/api/__fixtures__/city-detail.json';
import projectListingPage from '@/api/__fixtures__/project-listing-page.json';
import { getCityDetail } from '@/api/endpoints/catalog';
import { getListingPageContent, getListingPageFaqs } from '@/api/endpoints/content';
import { getProjectListing } from '@/api/endpoints/projects';
import { cityDetailSchema } from '@/api/schemas/catalog';
import { projectListingPageSchema, type ProjectSummary } from '@/api/schemas/project';
import CityRoute from '@/app/city/[slug]';
import {
  createTestQueryClient,
  fireEvent,
  renderWithProviders,
  screen,
  waitFor,
  within,
  settleQueries,
} from '@/test-utils/render';

jest.mock('@/api/endpoints/projects', () => ({
  ...jest.requireActual('@/api/endpoints/projects'),
  getProjectListing: jest.fn(),
}));
jest.mock('@/api/endpoints/catalog', () => ({
  ...jest.requireActual('@/api/endpoints/catalog'),
  getCityDetail: jest.fn(),
}));
jest.mock('@/api/endpoints/content', () => ({
  ...jest.requireActual('@/api/endpoints/content'),
  getListingPageContent: jest.fn(),
  getListingPageFaqs: jest.fn(),
}));
const mockParams: Record<string, string> = {};
const mockSetParams = jest.fn();
jest.mock('expo-router', () => ({
  router: {
    setParams: (...args: unknown[]) => mockSetParams(...args),
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  },
  useLocalSearchParams: () => mockParams,
}));

const page = projectListingPageSchema.parse(projectListingPage);
const city = cityDetailSchema.parse(cityDetail);
const base = page.projects[0]!;
const row = (
  id: number,
  name: string,
  locality: string,
  status = 'Ready To Move',
): ProjectSummary => ({
  ...base,
  id,
  projectName: name,
  slugURL: name.toLowerCase().replace(/ /g, '-'),
  projectLocality: locality,
  projectStatusName: status,
});
const projects = [
  row(1, 'Alpha Towers', 'Sector 150', 'New Launched'),
  row(2, 'Beta Homes', 'Sector-150'),
  row(3, 'Gamma Court', 'Sector 75'),
];
const LONG_GUIDE = `<h2>About Noida</h2><h2>Why Noida</h2>${'<p>Noida is planned and green. </p>'.repeat(20)}`;

let client: QueryClient;
function renderCity(slug: string, params: Record<string, string> = {}) {
  Object.keys(mockParams).forEach((key) => delete mockParams[key]);
  Object.assign(mockParams, { slug, ...params });
  client = createTestQueryClient();
  return renderWithProviders(
    <QueryClientProvider client={client}>
      <CityRoute />
    </QueryClientProvider>,
  );
}
const settle = () => settleQueries(client);

beforeEach(() => {
  mockSetParams.mockReset();
  (getProjectListing as jest.Mock)
    .mockReset()
    .mockResolvedValue({ ...page, total: 159, totalPages: 1 });
  (getCityDetail as jest.Mock)
    .mockReset()
    .mockResolvedValue({ ...city, cityDescription: LONG_GUIDE, projectList: projects });
  (getListingPageContent as jest.Mock).mockReset().mockResolvedValue({});
  (getListingPageFaqs as jest.Mock).mockReset().mockResolvedValue([]);
});

afterEach(async () => {
  if (client) await settleQueries(client);
});

describe('city page', () => {
  it('header: name, monument, project count; listing locked to the city', async () => {
    renderCity('noida');
    expect(screen.getByRole('header', { name: 'Property in Noida' })).toBeOnTheScreen();
    const banner = screen.getByTestId('city-banner');
    expect(await within(banner).findByText('3 projects')).toBeOnTheScreen();
    expect(await screen.findByText('159 projects')).toBeOnTheScreen();
    expect((getProjectListing as jest.Mock).mock.calls[0]?.[0]).toMatchObject({ city: 'noida' });
    // City is fixed: no removable chip, no city in the URL
    expect(screen.queryByRole('button', { name: 'Remove filter Noida' })).toBeNull();
    expect(mockSetParams).toHaveBeenLastCalledWith(
      expect.not.objectContaining({ city: expect.anything() }),
    );
    await settle();
  });

  it('guide: website title clean-up, collapsed until Read more', async () => {
    renderCity('noida');
    expect(await screen.findByTestId('city-description-preview')).toBeOnTheScreen();
    expect(screen.queryByText('About Noida')).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Read more' }));
    expect(screen.getByRole('header', { name: 'Why Noida' })).toBeOnTheScreen();
    expect(screen.queryByText('About Noida')).toBeNull();
    await settle();
  });

  it('locality chips filter on the device, with counts and URL param', async () => {
    renderCity('noida');
    const chip = await screen.findByRole('togglebutton', { name: 'Sector 150, 2 projects' });
    expect(screen.getByRole('togglebutton', { name: 'Sector 75, 1 project' })).toBeOnTheScreen();
    const calls = (getProjectListing as jest.Mock).mock.calls.length;

    fireEvent.press(chip);
    expect(await screen.findByText('2 projects')).toBeOnTheScreen();
    expect(screen.getByText('Alpha Towers')).toBeOnTheScreen();
    expect(screen.getByText('Beta Homes')).toBeOnTheScreen();
    expect(screen.queryByText('Gamma Court')).toBeNull();
    expect(screen.getByRole('togglebutton', { name: 'New Launch · 1' })).toBeOnTheScreen();
    expect(mockSetParams).toHaveBeenLastCalledWith(
      expect.objectContaining({ locality: 'Sector 150' }),
    );
    // No API request for the locality
    expect((getProjectListing as jest.Mock).mock.calls.length).toBe(calls);

    fireEvent.press(screen.getByRole('button', { name: 'Remove filter Sector 150' }));
    expect(await screen.findByText('159 projects')).toBeOnTheScreen();
    await settle();
  });

  it('opens with a locality from a shared link', async () => {
    renderCity('noida', { locality: 'Sector 75' });
    expect(await screen.findByText('Gamma Court')).toBeOnTheScreen();
    expect(screen.getByText('1 project')).toBeOnTheScreen();
    await settle();
  });

  it('city data failing still shows the listing, with a retry for the guide', async () => {
    (getCityDetail as jest.Mock).mockRejectedValue(new Error('boom'));
    renderCity('noida');
    expect(await screen.findByText('159 projects')).toBeOnTheScreen();
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Property in Noida' })).toBeOnTheScreen();
    await settle();
  });

  it('alias slugs use the canonical city; unknown cities are not found', async () => {
    renderCity('gurgaon');
    await waitFor(() => expect(getCityDetail).toHaveBeenCalledWith('gurugram', expect.anything()));
    await settle();

    renderCity('atlantis');
    expect(screen.getByText('We don’t have a page for this city.')).toBeOnTheScreen();
    expect(getCityDetail).toHaveBeenCalledTimes(1);
  });
});
