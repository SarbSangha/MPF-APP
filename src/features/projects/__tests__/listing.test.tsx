import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';

import projectListingPage from '@/api/__fixtures__/project-listing-page.json';
import { filtersFromParams } from '@/api/domain/listing';
import { getProjectListing } from '@/api/endpoints/projects';
import { ApiError } from '@/api/errors';
import { projectListingPageSchema } from '@/api/schemas/project';
import { ToastProvider } from '@/components/ui';
import {
  fireEvent,
  renderWithProviders,
  screen,
  waitFor,
  createTestQueryClient,
  setDeviceOffline,
  settleQueries,
} from '@/test-utils/render';

import { ListingHeader } from '../ListingHeader';
import { ListingStoreProvider, useListing } from '../listing-store';
import { ProjectListingScreen } from '../ProjectListingScreen';

jest.mock('@/api/endpoints/projects', () => ({
  ...jest.requireActual('@/api/endpoints/projects'),
  getProjectListing: jest.fn(),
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

const getListing = getProjectListing as jest.Mock;
const page = projectListingPageSchema.parse(projectListingPage);
const withTotal = (total: number, projects = page.projects) => ({
  ...page,
  total,
  totalPages: 1,
  projects,
});

let client: QueryClient | undefined;

function renderListing(params: Record<string, string> = {}) {
  Object.keys(mockParams).forEach((key) => delete mockParams[key]);
  Object.assign(mockParams, params);
  client = createTestQueryClient();
  return renderWithProviders(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <ProjectListingScreen listName="projects_all" title="All projects" />
      </ToastProvider>
    </QueryClientProvider>,
  );
}

const lastQuery = () => getListing.mock.calls.at(-1)?.[0];

beforeEach(() => {
  getListing.mockReset();
  client = undefined;
});

/** Wait for refetches started by the test, so none finish after it ends. */
async function settle() {
  if (client) await settleQueries(client);
}

describe('ProjectListingScreen states', () => {
  it('shows skeletons while loading', () => {
    getListing.mockReturnValue(new Promise(() => {}));
    renderListing();
    expect(screen.getByLabelText('Loading projects')).toBeOnTheScreen();
  });

  it('shows the count and project cards', async () => {
    getListing.mockResolvedValue(withTotal(159));
    renderListing({ city: 'noida' });
    expect(await screen.findByText('159 projects')).toBeOnTheScreen();
    expect(screen.getByText(page.projects[0]!.projectName)).toBeOnTheScreen();
    expect(lastQuery()).toMatchObject({ city: 'noida', page: 1 });
    await settle();
  });

  it('empty: explains and clears filters', async () => {
    getListing.mockResolvedValue(withTotal(0, []));
    renderListing({ city: 'bareilly', config: 'kiosk' });
    expect(await screen.findByText('No projects match')).toBeOnTheScreen();
    fireEvent.press(screen.getByRole('button', { name: 'Clear filters' }));
    await waitFor(() =>
      expect(lastQuery()).toMatchObject({ city: undefined, configType: undefined }),
    );
    await settle();
  });

  it('error without cached results: message and retry', async () => {
    getListing.mockRejectedValue(new ApiError({ kind: 'network', path: 'p', message: 'offline' }));
    renderListing();
    expect(await screen.findByText(/No internet connection/)).toBeOnTheScreen();
    getListing.mockResolvedValue(withTotal(1614));
    fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('1614 projects')).toBeOnTheScreen();
    await settle();
  });
});

describe('offline (real connectivity)', () => {
  it('shows saved results with the offline banner while the device is offline', async () => {
    getListing.mockResolvedValue(withTotal(159));
    renderListing({ city: 'noida' });
    await screen.findByText('159 projects');
    expect(screen.queryByText('You’re offline — showing saved results')).toBeNull();
    setDeviceOffline(true);
    expect(await screen.findByText('You’re offline — showing saved results')).toBeOnTheScreen();
    expect(screen.getByText('159 projects')).toBeOnTheScreen();
    setDeviceOffline(false);
    await settle();
  });
});

describe('search header and toolbar', () => {
  it('shows the count with what the results are', async () => {
    getListing.mockResolvedValue(withTotal(159));
    renderListing({ city: 'noida' });
    expect(await screen.findByText('159 projects')).toBeOnTheScreen();
    expect(screen.getByText('All projects in Noida')).toBeOnTheScreen();
    await settle();
  });

  it('search box opens Search; the heart opens Saved', async () => {
    const { router } = jest.requireMock<{ router: { push: jest.Mock } }>('expo-router');
    getListing.mockResolvedValue(withTotal(159));
    renderListing();
    await screen.findByText('159 projects');
    fireEvent.press(screen.getByRole('search', { name: 'City, locality or project' }));
    expect(router.push).toHaveBeenLastCalledWith('/search');
    fireEvent.press(screen.getByRole('button', { name: 'Saved projects' }));
    expect(router.push).toHaveBeenLastCalledWith('/saved');
    await settle();
  });

  it('a dropdown opens the sheet on its one group and shows the chosen value', async () => {
    getListing.mockImplementation(async (params: { budget?: string }) =>
      withTotal(params.budget ? 40 : 159),
    );
    renderListing({ city: 'noida' });
    await screen.findByText('159 projects');

    fireEvent.press(screen.getByRole('button', { name: 'Budget' }));
    expect(screen.queryByRole('togglebutton', { name: '3 BHK' })).toBeNull();
    fireEvent.press(screen.getAllByRole('togglebutton', { name: '1 – 3 Cr' }).at(-1)!);
    fireEvent.press(await screen.findByRole('button', { name: 'Show 40 projects' }));

    expect(await screen.findByText('40 projects')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Budget: 1 – 3 Cr' })).toBeOnTheScreen();
    await settle();
  });
});

describe('filters sheet', () => {
  it('shows a live count for the draft and applies it', async () => {
    getListing.mockImplementation(async (params: { bhkType?: string; limit?: number }) =>
      withTotal(params.bhkType === '3 BHK' ? 119 : 159),
    );
    renderListing({ city: 'noida' });
    await screen.findByText('159 projects');

    fireEvent.press(screen.getByRole('button', { name: 'Filters, 1 active' }));
    const chips = screen.getAllByRole('togglebutton', { name: '3 BHK' });
    fireEvent.press(chips.at(-1)!);

    const apply = await screen.findByRole('button', { name: 'Show 119 projects' });
    fireEvent.press(apply);
    expect(await screen.findByText('119 projects')).toBeOnTheScreen();
    expect(lastQuery()).toMatchObject({ city: 'noida', bhkType: '3 BHK', tab: 'residential' });
    await settle();
  });

  it('lists popular cities first and expands to all of them', async () => {
    getListing.mockResolvedValue(withTotal(1614));
    renderListing();
    await screen.findByText('1614 projects');
    fireEvent.press(screen.getByRole('button', { name: 'Filters' }));
    expect(screen.getByRole('togglebutton', { name: 'Gurugram' })).toBeOnTheScreen();
    expect(screen.queryByRole('togglebutton', { name: 'Agra' })).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: /Show all \d+ cities/ }));
    expect(screen.getByRole('togglebutton', { name: 'Agra' })).toBeOnTheScreen();
    await settle();
  });

  it('keeps a chosen city that isn’t popular visible, and shows choices beside headings', async () => {
    getListing.mockResolvedValue(withTotal(12));
    renderListing({ city: 'agra' });
    await screen.findByText('12 projects');
    fireEvent.press(screen.getByRole('button', { name: 'Filters, 1 active' }));
    expect(screen.getByRole('togglebutton', { name: 'Agra' })).toBeOnTheScreen();
    fireEvent.press(screen.getAllByRole('togglebutton', { name: '3 BHK' }).at(-1)!);
    expect(screen.getByLabelText('Configuration: 3 BHK')).toBeOnTheScreen();
    await settle();
  });

  it('"Clear all" resets the draft to the screen’s starting filters', async () => {
    getListing.mockImplementation(async (params: { city?: string }) =>
      withTotal(params.city ? 159 : 1614),
    );
    renderListing({ city: 'noida' });
    await screen.findByText('159 projects');
    fireEvent.press(screen.getByRole('button', { name: 'Filters, 1 active' }));
    fireEvent.press(screen.getAllByRole('button', { name: 'Clear all' }).at(-1)!);
    expect(await screen.findByRole('button', { name: 'Show 1614 projects' })).toBeOnTheScreen();
    await settle();
  });
});

describe('ListingHeader', () => {
  function Probe() {
    const filters = useListing((state) => state.filters);
    return <>{JSON.stringify(filters)}</>;
  }

  function renderHeader(offline = false) {
    const onChanged = jest.fn();
    renderWithProviders(
      <ListingStoreProvider initial={filtersFromParams({ city: 'noida', bhk: '3-bhk' })}>
        <ListingHeader
          total={119}
          title="Residential projects"
          subtitle="in Noida"
          quickFilterCounts={{ new: 6, 'under-construction': 27, ready: 86, 'ultra-luxury': 0 }}
          onChanged={onChanged}
          offline={offline}
          refreshError={null}
          onRetry={jest.fn()}
        />
        <Probe />
      </ListingStoreProvider>,
    );
    return { onChanged };
  }

  it('removes a filter from its chip', () => {
    const { onChanged } = renderHeader();
    fireEvent.press(screen.getByRole('button', { name: 'Remove filter Noida' }));
    expect(screen.queryByText(/"city"/)).toBeNull();
    expect(onChanged).toHaveBeenCalled();
  });

  it('shows quick-filter counts and hides empty ones', () => {
    renderHeader();
    expect(screen.getByRole('togglebutton', { name: 'New Launch · 6' })).toBeOnTheScreen();
    expect(screen.queryByRole('togglebutton', { name: /Ultra Luxury/ })).toBeNull();
  });

  it('shows the offline banner over cached results', () => {
    renderHeader(true);
    expect(screen.getByText('You’re offline — showing saved results')).toBeOnTheScreen();
  });
});
