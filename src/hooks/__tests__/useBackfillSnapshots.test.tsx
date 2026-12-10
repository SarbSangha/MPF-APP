import { QueryClientProvider } from '@tanstack/react-query';

import projectDetail from '@/api/__fixtures__/project-detail.json';
import { getProjectDetail } from '@/api/endpoints/projects';
import { ApiError } from '@/api/errors';
import { projectDetailSchema } from '@/api/schemas/project';
import { useRecentViewedStore } from '@/stores/recent-viewed-store';
import { useSavedStore } from '@/stores/saved-store';
import { createTestQueryClient, renderHook, waitFor } from '@/test-utils/render';

import { useBackfillSnapshots } from '../useBackfillSnapshots';

jest.mock('@/api/endpoints/projects', () => ({
  ...jest.requireActual('@/api/endpoints/projects'),
  getProjectDetail: jest.fn(),
}));

const getDetail = getProjectDetail as jest.Mock;
const detail = projectDetailSchema.parse(projectDetail); // ace-hanei · ACE · New Launch

/** As stored before Dec 2026: no builder, no status */
const old = (slug: string) => ({
  slug,
  name: slug,
  image: null,
  locality: 'Sector 12',
  price: '1.88',
});

function run() {
  const client = createTestQueryClient();
  renderHook(() => useBackfillSnapshots(), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

beforeEach(() => {
  getDetail.mockReset();
  useRecentViewedStore.setState({ projects: [] });
  useSavedStore.setState({ projects: [] });
});

describe('useBackfillSnapshots', () => {
  it('fills builder and status of old entries in both lists, keeping their dates', async () => {
    getDetail.mockResolvedValue(detail);
    useRecentViewedStore.setState({ projects: [{ ...old('ace-hanei'), viewedAt: 1 }] });
    useSavedStore.setState({ projects: [{ ...old('ace-hanei'), savedAt: 2 }] });
    run();
    await waitFor(() =>
      expect(useRecentViewedStore.getState().projects[0]).toMatchObject({
        builder: 'ACE',
        status: 'new-launch',
        viewedAt: 1,
      }),
    );
    expect(useSavedStore.getState().projects[0]).toMatchObject({ builder: 'ACE', savedAt: 2 });
    // One project, one request, though it's in both lists
    expect(getDetail).toHaveBeenCalledTimes(1);
  });

  it('leaves complete entries alone (null means "has none")', () => {
    useRecentViewedStore.setState({
      projects: [{ ...old('x'), builder: null, status: null, viewedAt: 1 }],
    });
    run();
    expect(getDetail).not.toHaveBeenCalled();
  });

  it('a project the site no longer has is marked as having none; offline is retried', async () => {
    getDetail.mockImplementation(async (slug: string) => {
      throw new ApiError(
        slug === 'gone'
          ? { kind: 'not-found', path: 'p', message: 'gone' }
          : { kind: 'network', path: 'p', message: 'offline' },
      );
    });
    useRecentViewedStore.setState({
      projects: [
        { ...old('gone'), viewedAt: 1 },
        { ...old('later'), viewedAt: 2 },
      ],
    });
    run();
    await waitFor(() =>
      expect(useRecentViewedStore.getState().projects[0]).toMatchObject({
        builder: null,
        status: null,
      }),
    );
    await waitFor(() => expect(getDetail).toHaveBeenCalledWith('later', expect.anything()));
    expect(useRecentViewedStore.getState().projects[1]!.builder).toBeUndefined();
  });
});
