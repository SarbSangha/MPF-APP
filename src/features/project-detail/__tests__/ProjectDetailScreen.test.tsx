import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { Linking, Share } from 'react-native';

import projectDetail from '@/api/__fixtures__/project-detail.json';
import cityDetail from '@/api/__fixtures__/city-detail.json';
import { getCityDetail } from '@/api/endpoints/catalog';
import { getProjectDetail } from '@/api/endpoints/projects';
import { cityDetailSchema } from '@/api/schemas/catalog';
import { ApiError } from '@/api/errors';
import { setLeadService } from '@/api/leads';
import { projectDetailSchema } from '@/api/schemas/project';
import { ToastProvider } from '@/components/ui';
import { PROJECT_ACTIONS } from '@/config/contact';
import { analytics } from '@/lib/analytics';
import { useRecentViewedStore } from '@/stores/recent-viewed-store';
import { useSavedStore } from '@/stores/saved-store';
import { takeAfterVerify, useVerifiedPhoneStore } from '@/stores/verified-phone-store';
import {
  createTestQueryClient,
  fireEvent,
  renderWithProviders,
  screen,
  waitFor,
  setDeviceOffline,
  settleQueries,
  within,
} from '@/test-utils/render';

import { ProjectDetailScreen } from '../ProjectDetailScreen';

jest.mock('@/api/endpoints/catalog', () => ({
  ...jest.requireActual('@/api/endpoints/catalog'),
  getNearbyBenefits: jest.fn(async () => [
    { id: 1, benefitName: 'School', benefitIcon: 'school.png', altTag: null },
  ]),
  getCityDetail: jest.fn(),
}));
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

  it('offline with saved data: the project stays on screen with a banner (real connectivity)', async () => {
    renderDetail();
    await screen.findByRole('header', { name: 'ACE Hanei' });
    expect(screen.queryByText('You’re offline — showing saved details')).toBeNull();
    setDeviceOffline(true);
    expect(await screen.findByText('You’re offline — showing saved details')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'ACE Hanei' })).toBeOnTheScreen();
    setDeviceOffline(false);
    expect(screen.queryByText('You’re offline — showing saved details')).toBeNull();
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
    ).toHaveLength(7);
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
    getDetail.mockResolvedValue({
      ...detail,
      galleryImages: [],
      floorPlans: [],
      amenities: [],
      locationBenefits: [],
      locationMap: null,
      locationDesc: null,
      faqs: [],
      builder: null,
    });
    renderDetail();
    await screen.findByRole('header', { name: 'ACE Hanei' });
    expect(screen.queryAllByRole('tab')).toHaveLength(0); // one section: no tab bar
    expect(screen.queryByTestId('section-amenities')).toBeNull();
    expect(screen.queryByTestId('section-location')).toBeNull();
    expect(screen.queryByTestId('section-builder')).toBeNull();
    expect(screen.queryByTestId('section-faqs')).toBeNull();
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
  const submit = jest.fn(async () => ({ reference: 'LEAD-1' }));

  beforeEach(() => {
    openURL.mockReset().mockResolvedValue(true);
    submit.mockClear();
    // A number verified earlier on this phone (welcome screen or an earlier call)
    useVerifiedPhoneStore.setState({ phone: '9811022233', contactLeads: {} });
    setLeadService({
      kind: 'api',
      otpSource: 'website',
      sendOtp: jest.fn(),
      verifyOtp: jest.fn(),
      submit,
      tokenForVerifiedPhone: () => ({ token: 'device-verified' }),
    });
  });
  afterEach(() => {
    setLeadService(null);
    useVerifiedPhoneStore.setState({ phone: null, contactLeads: {} });
  });

  it('Call by a verified number also logs one CRM lead for the project (one a day)', async () => {
    renderDetail();
    await screen.findByRole('header', { name: 'ACE Hanei' });
    fireEvent.press(screen.getByTestId('action-call'));
    await waitFor(() => expect(openURL).toHaveBeenCalledWith('tel:+918920024793'));
    await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
    expect(submit).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'App Call',
        phone: '9811022233',
        enquiryFrom: 'App Call - ACE Hanei',
        projectLink: 'https://www.mypropertyfact.in/ace-hanei',
      }),
      'device-verified',
    );
    // A second tap the same day calls again but doesn't send a second lead
    fireEvent.press(screen.getByTestId('action-call'));
    await waitFor(() => expect(openURL).toHaveBeenCalledTimes(2));
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it('an unverified Call asks for the number first, then dials', async () => {
    useVerifiedPhoneStore.setState({ phone: null });
    renderDetail();
    await screen.findByRole('header', { name: 'ACE Hanei' });
    fireEvent.press(screen.getByTestId('action-whatsapp'));
    expect(mockPush).toHaveBeenLastCalledWith('/verify-phone?reason=whatsapp');
    expect(openURL).not.toHaveBeenCalled();
    // The verify screen succeeds: the number is remembered and the chat goes ahead
    useVerifiedPhoneStore.getState().setVerified('9811022233');
    takeAfterVerify()?.();
    await waitFor(() => expect(openURL).toHaveBeenCalledWith(expect.stringContaining('wa.me')));
    await waitFor(() =>
      expect(submit).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'App WhatsApp', whatsapp: '9811022233' }),
        'device-verified',
      ),
    );
  });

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

describe('project detail part 2', () => {
  const openURL = jest.spyOn(Linking, 'openURL');
  beforeEach(() => openURL.mockReset().mockResolvedValue(true));

  it('amenities: first 8 inline, View all opens every amenity', async () => {
    renderDetail();
    const section = await screen.findByTestId('section-amenities');
    expect(within(section).getByText('23 amenities')).toBeOnTheScreen();
    const sheet = screen.getByTestId('amenities-sheet');
    const all = within(section).getAllByTestId('amenity-tile');
    const inSheet = within(sheet).getAllByTestId('amenity-tile');
    expect(inSheet).toHaveLength(23);
    expect(all.length - inSheet.length).toBe(8); // inline preview
    fireEvent.press(screen.getByRole('button', { name: 'View all 23 amenities' }));
  });

  it('location: nearby places with distances, map image, facts and Open in Maps', async () => {
    renderDetail();
    const section = await screen.findByTestId('section-location');
    expect(
      within(section).getByLabelText('GD Goenka International School, 2 Km'),
    ).toBeOnTheScreen();
    expect(within(section).getByTestId('location-map')).toBeOnTheScreen();
    expect(within(section).getAllByText('On Request').length).toBeGreaterThan(0); // city/state null
    fireEvent.press(within(section).getByRole('button', { name: 'Open in Maps' }));
    await waitFor(() =>
      expect(openURL).toHaveBeenCalledWith(
        expect.stringMatching(
          /^https:\/\/(www\.google\.com\/maps\/search\/\?api=1&query|maps\.apple\.com\/\?q)=ACE%20Hanei/,
        ),
      ),
    );
  });

  it('builder, FAQs, why-consider points and the lead-gated brochure', async () => {
    renderDetail();
    const builder = await screen.findByTestId('section-builder');
    expect(
      within(builder).getByRole('header', { name: 'About The Builder ACE' }),
    ).toBeOnTheScreen();
    fireEvent.press(within(builder).getByRole('button', { name: 'More projects by ACE' }));
    expect(mockPush).toHaveBeenCalledWith('/builder/ace');

    const faqs = screen.getByTestId('section-faqs');
    fireEvent.press(
      within(faqs).getByRole('button', { name: 'What is the location of ACE Hanei?' }),
    );
    expect(within(faqs).getByText(/Plot No. GH-5/)).toBeOnTheScreen();

    expect(screen.getByTestId('section-why')).toBeOnTheScreen();

    fireEvent.press(screen.getByRole('button', { name: 'Download brochure' }));
    expect(mockPush).toHaveBeenCalledWith(
      '/enquiry?project=ace-hanei&purpose=brochure&source=brochure',
    );
  });

  it('similar and price-range projects from the city list; none without a city', async () => {
    const city = cityDetailSchema.parse(cityDetail);
    const [a, b] = city.projectList;
    (getCityDetail as jest.Mock).mockResolvedValue({
      ...city,
      projectList: [
        {
          ...a!,
          id: 901,
          slugURL: 'near-price',
          cityName: 'Noida',
          propertyTypeName: 'Residential',
          projectPrice: '1.9',
        },
        {
          ...b!,
          id: 902,
          slugURL: 'far-price',
          cityName: 'Noida',
          propertyTypeName: 'Residential',
          projectPrice: '5',
        },
      ],
    });
    getDetail.mockResolvedValue({ ...detail, city: 'Noida', propertyTypeName: 'Residential' });
    renderDetail();
    const similar = await screen.findByTestId('similar-projects');
    expect(within(similar).getAllByTestId(/similar-projects-card-/)).toHaveLength(2);
    const priceRange = screen.getByTestId('price-range-projects');
    expect(within(priceRange).getAllByTestId(/price-range-projects-card-/)).toHaveLength(1);
    expect(getCityDetail).toHaveBeenCalledWith('noida', expect.anything());
  });

  it('a project without a city never loads the city list', async () => {
    (getCityDetail as jest.Mock).mockClear();
    renderDetail();
    await screen.findByTestId('section-faqs');
    expect(screen.queryByTestId('similar-projects')).toBeNull();
    expect(getCityDetail).not.toHaveBeenCalled();
  });
});
