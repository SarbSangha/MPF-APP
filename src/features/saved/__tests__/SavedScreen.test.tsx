import { useAuthStore } from '@/stores/auth-store';
import { QueryClientProvider } from '@tanstack/react-query';

import { getProjectDetail } from '@/api/endpoints/projects';
import { ToastProvider } from '@/components/ui';
import { analytics } from '@/lib/analytics';
import { useSavedStore } from '@/stores/saved-store';
import {
  act,
  createTestQueryClient,
  fireEvent,
  renderWithProviders,
  screen,
} from '@/test-utils/render';

import { SavedScreen } from '../SavedScreen';

jest.mock('@/api/endpoints/projects', () => ({
  ...jest.requireActual('@/api/endpoints/projects'),
  getProjectDetail: jest.fn(() => new Promise(() => {})),
}));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args) },
}));

const saved = (slug: string, name: string) => ({
  slug,
  name,
  image: null,
  locality: 'Sector 150, Noida',
  price: '1.88',
  savedAt: 1,
});

function renderSaved() {
  return renderWithProviders(
    <QueryClientProvider client={createTestQueryClient()}>
      <ToastProvider>
        <SavedScreen />
      </ToastProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  mockPush.mockReset();
  useSavedStore.setState({ projects: [] });
});

describe('Saved tab', () => {
  it('empty: explains saving and links to the listing', () => {
    renderSaved();
    expect(screen.getByText('No saved projects yet')).toBeOnTheScreen();
    expect(screen.getByText(/Save projects to compare later/)).toBeOnTheScreen();
    fireEvent.press(screen.getByRole('button', { name: 'Browse projects' }));
    expect(mockPush).toHaveBeenCalledWith('/projects/all');
  });

  it('lists saved projects with a count and the sync note; opens one (prefetching it)', () => {
    useSavedStore.setState({
      projects: [saved('ace-hanei', 'ACE Hanei'), saved('b', 'Beta Homes')],
    });
    renderSaved();
    expect(screen.getByText('2 saved projects')).toBeOnTheScreen();
    // Signed out: on this phone only. Signed in: synced.
    expect(screen.getByText(/Sign in to keep them on your account/)).toBeOnTheScreen();
    act(() =>
      useAuthStore.setState({
        status: 'signedIn',
        user: { id: 'u', phone: '9811022233', name: '', email: '' },
      }),
    );
    expect(screen.getByText('Synced to your account')).toBeOnTheScreen();
    act(() => useAuthStore.setState({ status: 'signedOut', user: null }));
    // Each card's own spoken label and its price both say the price
    expect(screen.getAllByLabelText(/1\.88 crore rupees/).length).toBe(4);
    fireEvent.press(screen.getByRole('link', { name: /^ACE Hanei\. Sector 150, Noida\./ }));
    expect(mockPush).toHaveBeenCalledWith('/project/ace-hanei');
    expect(getProjectDetail).toHaveBeenCalledWith('ace-hanei', expect.anything());
  });

  it('remove takes it off the list, with Undo', async () => {
    const track = jest.spyOn(analytics, 'track');
    useSavedStore.setState({ projects: [saved('ace-hanei', 'ACE Hanei')] });
    renderSaved();
    fireEvent.press(screen.getByRole('button', { name: 'Remove ACE Hanei from saved' }));
    expect(useSavedStore.getState().projects).toEqual([]);
    expect(track).toHaveBeenCalledWith({
      name: 'save_item',
      params: { projectSlug: 'ace-hanei', saved: false },
    });
    expect(await screen.findByText('No saved projects yet')).toBeOnTheScreen();
    fireEvent.press(screen.getByRole('button', { name: 'Undo' }));
    expect(useSavedStore.getState().projects.map((p) => p.slug)).toEqual(['ace-hanei']);
  });
});
