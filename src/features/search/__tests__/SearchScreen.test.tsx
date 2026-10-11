import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import projectListingPage from '@/api/__fixtures__/project-listing-page.json';
import { getBuilders } from '@/api/endpoints/catalog';
import { getProjectListing } from '@/api/endpoints/projects';
import { projectListingPageSchema } from '@/api/schemas/project';
import { useRecentSearchStore } from '@/stores/recent-search-store';
import { act, fireEvent, renderWithProviders, screen } from '@/test-utils/render';

import { SearchScreen } from '../SearchScreen';

jest.mock('@/api/endpoints/projects', () => ({
  ...jest.requireActual('@/api/endpoints/projects'),
  getProjectListing: jest.fn(),
}));
jest.mock('@/api/endpoints/catalog', () => ({
  ...jest.requireActual('@/api/endpoints/catalog'),
  getBuilders: jest.fn(),
}));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: { push: (href: string) => mockPush(href) },
  useFocusEffect: () => {},
}));

const page = projectListingPageSchema.parse(projectListingPage);
const [first] = page.projects;

function renderSearch() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderWithProviders(
    <QueryClientProvider client={client}>
      <SearchScreen />
    </QueryClientProvider>,
  );
}

function type(text: string) {
  fireEvent.changeText(screen.getByLabelText('Search project, builder, locality or city'), text);
  act(() => jest.advanceTimersByTime(350));
}

beforeEach(() => {
  jest.useFakeTimers();
  mockPush.mockReset();
  useRecentSearchStore.setState({ terms: [] });
  (getProjectListing as jest.Mock).mockResolvedValue({ ...page, total: 39 });
  (getBuilders as jest.Mock).mockResolvedValue([{ id: 6, builderName: 'ACE', slugUrl: 'ace' }]);
});
afterEach(() => jest.useRealTimers());

describe('SearchScreen', () => {
  it('shows popular cities when empty', () => {
    renderSearch();
    expect(screen.getByText('Popular cities')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Noida' })).toBeOnTheScreen();
  });

  it('suggests grouped results after 2 characters, using suggest mode', async () => {
    renderSearch();
    type('a');
    expect(getProjectListing).not.toHaveBeenCalled();
    type('ace');
    expect(await screen.findByText('Projects')).toBeOnTheScreen();
    expect(screen.getByText('Builders')).toBeOnTheScreen();
    expect(screen.getByText('39 projects')).toBeOnTheScreen();
    expect(getProjectListing).toHaveBeenLastCalledWith(
      expect.objectContaining({ q: 'ace', suggest: true }),
      expect.anything(),
    );
  });

  it('opens a suggestion and remembers the search', async () => {
    renderSearch();
    type('ace');
    fireEvent.press(
      await screen.findByRole('button', { name: new RegExp(`^${first!.projectName}`) }),
    );
    expect(mockPush).toHaveBeenCalledWith(`/project/${first!.slugURL}`);
    expect(useRecentSearchStore.getState().terms).toEqual(['ace']);
  });

  it('"See all" opens the listing with the query', async () => {
    renderSearch();
    type('sector 150');
    fireEvent.press(
      await screen.findByRole('button', { name: 'See all results for “sector 150”' }),
    );
    expect(mockPush).toHaveBeenCalledWith('/projects/all?q=sector%20150');
  });

  it('shows no-results help', async () => {
    (getProjectListing as jest.Mock).mockResolvedValue({ ...page, total: 0, projects: [] });
    renderSearch();
    type('zzzz');
    expect(await screen.findByText('No matches for “zzzz”')).toBeOnTheScreen();
  });

  it('lists recent searches; each can be removed', () => {
    useRecentSearchStore.setState({ terms: ['ace', 'noida'] });
    renderSearch();
    expect(screen.getByText('Recent searches')).toBeOnTheScreen();
    fireEvent.press(screen.getByRole('button', { name: 'Remove ace from recent searches' }));
    expect(useRecentSearchStore.getState().terms).toEqual(['noida']);
  });
});
