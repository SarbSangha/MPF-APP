import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { Linking, Share } from 'react-native';

import projectDetail from '@/api/__fixtures__/project-detail.json';
import { getProjectDetail } from '@/api/endpoints/projects';
import { ApiError } from '@/api/errors';
import { projectDetailSchema } from '@/api/schemas/project';
import { ToastProvider } from '@/components/ui';
import { PROJECT_ACTIONS } from '@/config/contact';
import { analytics } from '@/lib/analytics';
import { useRecentViewedStore } from '@/stores/recent-viewed-store';
import { useSavedStore } from '@/stores/saved-store';
import {
  act,
  createTestQueryClient,
  fireEvent,
  renderWithProviders,
  screen,
  waitFor,
  settleQueries,
  within,
} from '@/test-utils/render';

import { ProjectDetailScreen } from '../ProjectDetailScreen';

jest.mock('@/api/endpoints/projects', () => ({
  ...jest.requireActual('@/api/endpoints/projects'),
  getProjectDetail: jest.fn(),
}));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  },
}));

const getDetail = getProjectDetail as jest.Mock;
const detail = projectDetailSchema.parse(projectDetail);
let client: QueryClient;

function renderDetail(slug = 'ace-hanei') {
  client = createTestQueryClient();
  return renderWithProviders(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <ProjectDetailScreen slug={slug} />
      </ToastProvider>
    </QueryClientProvider>,
  );
}

const mutableActions = PROJECT_ACTIONS as { mode: 'direct' | 'website' };
let track: jest.SpyInstance;

beforeEach(() => {
  getDetail.mockReset().mockResolvedValue(detail);
  mockPush.mockReset();
  mutableActions.mode = 'direct';
  useSavedStore.setState({ projects: [] });
  useRecentViewedStore.setState({ projects: [] });
  track = jest.spyOn(analytics, 'track');
  track.mockClear();
});

// Requests and the hero carousel's FlatList batches finish inside the test
afterEach(async () => {
  await settleQueries(client);
});

describe('project detail states', () => {
  it('skeleton while loading', () => {
    getDetail.mockReturnValue(new Promise(() => {}));
    renderDetail();
    expect(screen.getByLabelText('Loading project')).toBeOnTheScreen();
  });

  it('not found (unknown or hidden project): explains and links to the listing', async () => {
    getDetail.mockRejectedValue(new ApiError({ kind: 'not-found', path: 'p', message: 'nf' }));
    renderDetail('ashiana-amarah');
    expect(await screen.findByText('Project not available')).toBeOnTheScreen();
    fireEvent.press(screen.getByRole('button', { name: 'Browse projects' }));
  });

  it('error with retry', async () => {
    getDetail.mockRejectedValue(
      new ApiError({ kind: 'http', status: 500, path: 'p', message: 'x' }),
    );
    renderDetail();
    expect(await screen.findByText(/Something went wrong on our side/)).toBeOnTheScreen();
    getDetail.mockResolvedValue(detail);
    fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('header', { name: 'ACE Hanei' })).toBeOnTheScreen();
  });

  it('offline with cached data: shows the project and a banner', async () => {
    renderDetail();
    await screen.findByRole('header', { name: 'ACE Hanei' });
    getDetail.mockRejectedValue(new ApiError({ kind: 'network', path: 'p', message: 'off' }));
    await act(() => client.refetchQueries());
    expect(await screen.findByText('You’re offline — showing saved details')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'ACE Hanei' })).toBeOnTheScreen();
  });
});

describe('project detail content', () => {
  it('hero, key facts (RERA number, status from ID, builder) and non-empty tabs', async () => {
    renderDetail();
    expect(await screen.findByRole('header', { name: 'ACE Hanei' })).toBeOnTheScreen();
    expect(screen.getByTestId('hero-counter')).toHaveTextContent('1 / 5');
    const facts = screen.getByTestId('key-facts');
    expect(within(facts).getByText('RERA: UPRERAPRJ677887/10/2024')).toBeOnTheScreen();
    expect(within(facts).getAllByText('New Launch').length).toBeGreaterThan(0);
    expect(within(facts).getByLabelText('Price, 1.88 crore rupees')).toBeOnTheScreen();
    expect(within(facts).getByText('Residential')).toBeOnTheScreen();
    fireEvent.press(within(facts).getByRole('link', { name: 'ACE' }));
    expect(mockPush).toHaveBeenCalledWith('/builder/ace');
    expect(
      screen.getAllByRole('tab').map((tab) => tab.props.accessibilityLabel ?? ''),
    ).toHaveLength(3);
  });

  it('a pressed tab becomes the selected tab and stays selected while the page scrolls', async () => {
    renderDetail();
    await screen.findByRole('header', { name: 'ACE Hanei' });
    fireEvent.press(screen.getByTestId('tab-floorPlans'));
    expect(screen.getByTestId('tab-floorPlans')).toBeSelected();
    fireEvent.scroll(screen.getByTestId('project-scroll'), {
      nativeEvent: {
        contentOffset: { y: 10 },
        layoutMeasurement: { height: 800, width: 400 },
        contentSize: { height: 3000, width: 400 },
      },
    });
    expect(screen.getByTestId('tab-floorPlans')).toBeSelected();
    expect(screen.getByTestId('tab-overview')).not.toBeSelected();
  });

  it('hides empty tabs', async () => {
    getDetail.mockResolvedValue({ ...detail, galleryImages: [], floorPlans: [] });
    renderDetail();
    await screen.findByRole('header', { name: 'ACE Hanei' });
    expect(screen.queryAllByRole('tab')).toHaveLength(0); // one section: no tab bar
    expect(screen.queryByTestId('section-gallery')).toBeNull();
    expect(screen.queryByTestId('section-floor-plans')).toBeNull();
  });

  it('floor plans grouped by BHK: sizes, no placeholder image, Get price opens Enquire with the plan', async () => {
    renderDetail();
    await screen.findByTestId('section-floor-plans');
    expect(screen.getByRole('togglebutton', { name: '2 BHK, 1 plan' })).toBeOnTheScreen();
    expect(screen.getByText('1342 sq ft · 124.68 sq m')).toBeOnTheScreen();
    fireEvent.press(screen.getByRole('togglebutton', { name: '4 BHK, 1 plan' }));
    expect(screen.getByText('2336 sq ft · 217.02 sq m')).toBeOnTheScreen();
    expect(screen.getByText('Price on request')).toBeOnTheScreen();
    expect(screen.queryByTestId('floor-plan-image')).toBeNull();

    fireEvent.press(screen.getByRole('button', { name: 'Get price' }));
    expect(mockPush).toHaveBeenCalledWith(
      '/enquiry?project=ace-hanei&plan=4BHK&purpose=quotation&source=floor_plan',
    );
    expect(track).toHaveBeenCalledWith({
      name: 'floorplan_price_request',
      params: { projectSlug: 'ace-hanei', planType: '4BHK', mode: 'direct' },
    });
  });

  it('floor plans show the image and price when the API sends them', async () => {
    getDetail.mockResolvedValue({
      ...detail,
      floorPlans: [{ ...detail.floorPlans[0]!, floorPlanImage: '2bhk.jpg', price: '1.25' }],
    });
    renderDetail();
    await screen.findByTestId('section-floor-plans');
    expect(screen.getByTestId('floor-plan-image')).toBeOnTheScreen();
    expect(screen.getAllByLabelText('Price, 1.25 crore rupees').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Get price' })).toBeNull();
  });

  it('price on the photo hero as well as in key facts', async () => {
    renderDetail();
    await screen.findByRole('header', { name: 'ACE Hanei' });
    expect(screen.getByLabelText('Starting price, 1.88 crore rupees')).toBeOnTheScreen();
    expect(
      within(screen.getByTestId('key-facts')).getByLabelText('Price, 1.88 crore rupees'),
    ).toBeOnTheScreen();
  });

  it('records the view: analytics and recently viewed', async () => {
    renderDetail();
    await screen.findByRole('header', { name: 'ACE Hanei' });
    expect(track).toHaveBeenCalledWith({
      name: 'view_item',
      params: { projectSlug: 'ace-hanei', city: undefined, builder: 'ace' },
    });
    expect(useRecentViewedStore.getState().projects[0]).toMatchObject({
      slug: 'ace-hanei',
      name: 'ACE Hanei',
    });
  });
});

describe('gallery viewer', () => {
  it('opens from the grid at the photo’s position, counts, and closes with the button or Back', async () => {
    renderDetail();
    await screen.findByTestId('section-gallery');
    // Gallery photos follow the 2 desktop banners in the viewer
    fireEvent.press(screen.getByTestId('gallery-photo-0'));
    expect(screen.getByTestId('gallery-counter')).toHaveTextContent('3 / 5');

    fireEvent(screen.getByTestId('gallery-pager'), 'swipe', 3);
    expect(screen.getByTestId('gallery-counter')).toHaveTextContent('4 / 5');

    fireEvent.press(screen.getByRole('button', { name: 'Close gallery' }));
    expect(screen.queryByTestId('gallery-counter')).toBeNull();

    fireEvent.press(screen.getByTestId('hero-photo-0'));
    expect(screen.getByTestId('gallery-counter')).toHaveTextContent('1 / 5');
    // Android Back → Modal onRequestClose
    fireEvent(screen.UNSAFE_getByProps({ animationType: 'fade' }), 'requestClose');
    expect(screen.queryByTestId('gallery-counter')).toBeNull();
  });
});

describe('sticky action bar', () => {
  const openURL = jest.spyOn(Linking, 'openURL');

  beforeEach(() => openURL.mockReset().mockResolvedValue(true));

  it('direct mode: Call dials ivrNo, WhatsApp sends the website message, Enquire opens enquiry', async () => {
    renderDetail();
    await screen.findByRole('header', { name: 'ACE Hanei' });

    fireEvent.press(screen.getByTestId('action-call'));
    await waitFor(() => expect(openURL).toHaveBeenCalledWith('tel:+918920024793'));
    expect(track).toHaveBeenCalledWith({
      name: 'call_click',
      params: { projectSlug: 'ace-hanei', source: 'project_detail', mode: 'direct' },
    });

    fireEvent.press(screen.getByTestId('action-whatsapp'));
    await waitFor(() =>
      expect(openURL).toHaveBeenLastCalledWith(
        `https://wa.me/918920024793?text=${encodeURIComponent(
          "Hi, I'm interested in ACE Hanei and would like expert property advice. Project link: https://www.mypropertyfact.in/ace-hanei",
        )}`,
      ),
    );

    fireEvent.press(screen.getByTestId('action-enquire'));
    expect(mockPush).toHaveBeenCalledWith('/enquiry?project=ace-hanei&source=project_sticky');
    expect(track).toHaveBeenCalledWith({
      name: 'enquiry_open',
      params: { projectSlug: 'ace-hanei', source: 'project_detail', mode: 'direct' },
    });
  });

  it('falls back to the sales line when ivrNo is missing', async () => {
    getDetail.mockResolvedValue({ ...detail, ivrNo: null });
    renderDetail();
    await screen.findByRole('header', { name: 'ACE Hanei' });
    fireEvent.press(screen.getByTestId('action-call'));
    await waitFor(() => expect(openURL).toHaveBeenCalledWith('tel:+918920024793'));
  });

  it('website mode: Expert Advice · Enquire, events carry the mode', async () => {
    mutableActions.mode = 'website';
    renderDetail();
    await screen.findByRole('header', { name: 'ACE Hanei' });
    expect(screen.queryByTestId('action-call')).toBeNull();
    expect(screen.queryByTestId('action-whatsapp')).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Expert Advice' }));
    expect(mockPush).toHaveBeenCalledWith(
      '/enquiry?project=ace-hanei&kind=expert-advice&source=project_expert_advice',
    );
    expect(track).toHaveBeenCalledWith({
      name: 'enquiry_open',
      params: {
        projectSlug: 'ace-hanei',
        source: 'project_detail',
        mode: 'website',
        kind: 'expert_advice',
      },
    });
  });
});

describe('share and save', () => {
  it('shares the website URL', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction });
    renderDetail();
    await screen.findByRole('header', { name: 'ACE Hanei' });
    fireEvent.press(screen.getByTestId('hero-share'));
    await waitFor(() =>
      expect(share).toHaveBeenCalledWith({
        message: 'ACE Hanei on My Property Fact: https://www.mypropertyfact.in/ace-hanei',
        url: 'https://www.mypropertyfact.in/ace-hanei',
        title: 'ACE Hanei',
      }),
    );
    expect(track).toHaveBeenCalledWith({
      name: 'share',
      params: { contentType: 'project', id: 'ace-hanei' },
    });
  });

  it('heart saves and unsaves on the device', async () => {
    renderDetail();
    await screen.findByRole('header', { name: 'ACE Hanei' });
    fireEvent.press(screen.getByRole('togglebutton', { name: 'Save project' }));
    expect(useSavedStore.getState().projects[0]).toMatchObject({ slug: 'ace-hanei' });
    expect(await screen.findByText('Saved to your projects')).toBeOnTheScreen();
    expect(track).toHaveBeenCalledWith({
      name: 'save_item',
      params: { projectSlug: 'ace-hanei', saved: true },
    });
    fireEvent.press(screen.getByRole('togglebutton', { name: 'Remove from saved' }));
    expect(useSavedStore.getState().projects).toEqual([]);
  });
});
