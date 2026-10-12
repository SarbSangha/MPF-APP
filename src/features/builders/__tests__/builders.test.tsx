import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';

import builderDetail from '@/api/__fixtures__/builder-detail.json';
import builderList from '@/api/__fixtures__/builder-list.json';
import { getBuilderDetail, getBuilders } from '@/api/endpoints/catalog';
import { getProjectListing } from '@/api/endpoints/projects';
import { ApiError } from '@/api/errors';
import { builderDetailSchema, builderListSchema } from '@/api/schemas/catalog';
import BuilderRoute from '@/app/builder/[slug]';
import {
  createTestQueryClient,
  fireEvent,
  renderWithProviders,
  screen,
  settleQueries,
  within,
} from '@/test-utils/render';

import { BuildersDirectoryScreen } from '../BuildersDirectoryScreen';

jest.mock('@/api/endpoints/catalog', () => ({
  ...jest.requireActual('@/api/endpoints/catalog'),
  getBuilders: jest.fn(),
  getBuilderDetail: jest.fn(),
}));
jest.mock('@/api/endpoints/projects', () => ({
  ...jest.requireActual('@/api/endpoints/projects'),
  getProjectListing: jest.fn(),
}));
const mockPush = jest.fn();
const mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    setParams: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  },
  useLocalSearchParams: () => mockParams,
}));

const builders = builderListSchema.parse(builderList);
const detail = builderDetailSchema.parse(builderDetail);
let client: QueryClient;
const render = (ui: React.ReactElement) => {
  client = createTestQueryClient();
  return renderWithProviders(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
};

beforeEach(() => {
  mockPush.mockReset();
  (getBuilders as jest.Mock).mockReset().mockResolvedValue(builders);
  (getBuilderDetail as jest.Mock).mockReset().mockResolvedValue(detail);
  (getProjectListing as jest.Mock).mockReset();
});
afterEach(async () => {
  await settleQueries(client);
});

describe('builders directory', () => {
  it('lists builders A–Z with a count, searches, opens a builder', async () => {
    render(<BuildersDirectoryScreen />);
    expect(await screen.findByText(`${builders.length} builders`)).toBeOnTheScreen();
    const first = builders[0]!;
    const name = first.builderName.trim();
    fireEvent.changeText(screen.getByTestId('builders-search'), name.slice(0, 4));
    expect(await screen.findByRole('link', { name })).toBeOnTheScreen();
    fireEvent.press(screen.getByRole('link', { name }));
    expect(mockPush).toHaveBeenCalledWith(`/builder/${first.slugUrl}`);
  });

  it('empty search result', async () => {
    render(<BuildersDirectoryScreen />);
    await screen.findByTestId('builders-search');
    fireEvent.changeText(screen.getByTestId('builders-search'), 'zzzzzz');
    expect(await screen.findByText('No builders match')).toBeOnTheScreen();
  });

  it('error with retry when the list fails', async () => {
    (getBuilders as jest.Mock).mockRejectedValue(
      new ApiError({ kind: 'network', path: 'p', message: 'offline' }),
    );
    render(<BuildersDirectoryScreen />);
    expect(await screen.findByText(/No internet connection/)).toBeOnTheScreen();
  });
});

describe('builder page', () => {
  it('header and the builder’s projects, filtered on the device (no listing API call)', async () => {
    mockParams.slug = detail.slugURL;
    render(<BuilderRoute />);
    const intro = await screen.findByTestId('builder-intro');
    expect(
      within(intro).getByRole('header', { name: detail.builderName.trim() }),
    ).toBeOnTheScreen();
    expect(await screen.findByText(detail.projectList[0]!.projectName)).toBeOnTheScreen();
    expect(getProjectListing).not.toHaveBeenCalled();
  });

  it('unknown or hidden builders show not found', async () => {
    mockParams.slug = 'ashiana-housing';
    (getBuilderDetail as jest.Mock).mockRejectedValue(
      new ApiError({ kind: 'not-found', path: 'p', message: 'nf' }),
    );
    render(<BuilderRoute />);
    expect(await screen.findByText('We don’t have a page for this builder.')).toBeOnTheScreen();
  });
});
