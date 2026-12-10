import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';

import cityDetail from '@/api/__fixtures__/city-detail.json';
import reply from '@/api/__fixtures__/locate-score-reply.json';
import { getCityDetail } from '@/api/endpoints/catalog';
import { getLocateScore } from '@/api/endpoints/locate-score';
import { ApiError } from '@/api/errors';
import { cityDetailSchema } from '@/api/schemas/catalog';
import { locateScoreReplySchema } from '@/api/schemas/locate-score';
import { analytics } from '@/lib/analytics';
import {
  createTestQueryClient,
  fireEvent,
  renderWithProviders,
  screen,
  settleQueries,
} from '@/test-utils/render';

import { LocateScoreScreen } from '../LocateScoreScreen';
import { ToolsScreen } from '../ToolsScreen';

jest.mock('@/api/endpoints/catalog', () => ({
  ...jest.requireActual('@/api/endpoints/catalog'),
  getCityDetail: jest.fn(),
}));
jest.mock('@/api/endpoints/locate-score', () => ({ getLocateScore: jest.fn() }));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: {
    push: (href: string) => mockPush(href),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  },
}));

const city = cityDetailSchema.parse(cityDetail); // Noida, with its localities
const report = locateScoreReplySchema.parse(reply).result!; // Sector 150: 632 / 1000, D

/** Option labels in the open pickers (in tests every sheet's list is rendered) */
const labels = (pattern: RegExp) =>
  screen
    .getAllByRole('radio')
    .map((radio) => String(radio.props.accessibilityLabel))
    .filter((label) => pattern.test(label));

let client: QueryClient;
const render = (ui: React.ReactElement) => {
  client = createTestQueryClient();
  return renderWithProviders(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
};

beforeEach(() => {
  mockPush.mockReset();
  (getCityDetail as jest.Mock).mockReset().mockResolvedValue(city);
  (getLocateScore as jest.Mock).mockReset().mockResolvedValue(report);
});
afterEach(async () => {
  await settleQueries(client);
});

describe('Tools', () => {
  it('lists Locate Score and the two calculators; each opens its screen', () => {
    const track = jest.spyOn(analytics, 'track');
    render(<ToolsScreen />);
    fireEvent.press(screen.getByTestId('tool-locate-score'));
    expect(mockPush).toHaveBeenLastCalledWith('/locate-score');
    expect(track).toHaveBeenCalledWith({
      name: 'tool_open',
      params: { tool: 'locate-score', source: 'tools' },
    });
    fireEvent.press(screen.getByTestId('tool-emi'));
    expect(mockPush).toHaveBeenLastCalledWith('/calculator');
    fireEvent.press(screen.getByTestId('tool-eligibility'));
    expect(mockPush).toHaveBeenLastCalledWith('/calculator?tab=eligibility');
    track.mockRestore();
  });
});

describe('Locate Score', () => {
  it('scores a locality: total, grade, the six factors, strengths and next steps', async () => {
    const track = jest.spyOn(analytics, 'track');
    render(<LocateScoreScreen initialCity="noida" initialLocality="Sector 150" />);
    // Nothing is asked until the reader presses "Get score"
    expect(getLocateScore).not.toHaveBeenCalled();
    fireEvent.press(await screen.findByTestId('locate-score-submit'));

    expect(await screen.findByTestId('locate-score-report')).toBeOnTheScreen();
    expect(getLocateScore).toHaveBeenCalledWith('Noida', 'Sector 150', expect.anything());
    expect(screen.getByLabelText('632 out of 1000')).toBeOnTheScreen();
    expect(screen.getByText('D · Weak')).toBeOnTheScreen();
    expect(screen.getByText('Local Economy & Indicators')).toBeOnTheScreen();
    expect(screen.getByText('Existing Supply vs Demand')).toBeOnTheScreen();
    expect(screen.getByText('Strengths')).toBeOnTheScreen();
    expect(track).toHaveBeenCalledWith({
      name: 'locate_score',
      params: { city: 'Noida', locality: 'Sector 150', grade: 'D' },
    });

    fireEvent.press(screen.getByTestId('locate-score-projects'));
    expect(mockPush).toHaveBeenLastCalledWith('/projects/all?city=noida&locality=Sector+150');
    fireEvent.press(screen.getByTestId('locate-score-enquire'));
    expect(mockPush).toHaveBeenLastCalledWith('/enquiry?source=locate_score&kind=expert-advice');
    track.mockRestore();
  });

  it('localities come from the chosen city', async () => {
    render(<LocateScoreScreen initialCity="noida" />);
    fireEvent.press(await screen.findByRole('button', { name: 'Locality, not chosen' }));
    expect(screen.getAllByRole('radio', { name: city.localities[0]!.localityName }).length).toBe(1);
    expect(getCityDetail).toHaveBeenCalledWith('noida', expect.anything());
  });

  it('offers only the NCR cities the website does, and a city search', async () => {
    render(<LocateScoreScreen />);
    fireEvent.press(await screen.findByRole('button', { name: 'City, not chosen' }));
    const cities = labels(/^(?!Sector)/);
    expect(cities).toEqual([
      'Faridabad, Haryana',
      'Ghaziabad, Uttar Pradesh',
      'Greater Noida, Uttar Pradesh',
      'Gurugram, Haryana',
      'Noida, Uttar Pradesh',
    ]);
    fireEvent.changeText(screen.getByTestId('locate-city-search'), 'gur');
    expect(labels(/^(?!Sector)/)).toEqual(['Gurugram, Haryana']);
    fireEvent.changeText(screen.getByTestId('locate-city-search'), 'mumbai');
    expect(screen.getByText('No city matches “mumbai”')).toBeOnTheScreen();
  });

  it('localities: numbers in order, a search, and a typed locality can be used', async () => {
    (getCityDetail as jest.Mock).mockResolvedValue({
      ...city,
      localities: ['Sector 10', 'Sector 2', 'Sector 150', 'Sector 1'].map((name, id) => ({
        id,
        localityName: name,
      })),
    });
    render(<LocateScoreScreen initialCity="noida" />);
    fireEvent.press(await screen.findByRole('button', { name: 'Locality, not chosen' }));
    expect(labels(/^Sector/)).toEqual(['Sector 1', 'Sector 2', 'Sector 10', 'Sector 150']);
    fireEvent.changeText(screen.getByTestId('locate-locality-search'), '15');
    expect(labels(/^(Sector|Use)/)).toEqual(['Sector 150', 'Use “15”']);
    fireEvent.changeText(screen.getByTestId('locate-locality-search'), 'Sector 168');
    fireEvent.press(screen.getByRole('radio', { name: 'Use “Sector 168”' }));
    fireEvent.press(screen.getByTestId('locate-score-submit'));
    expect(await screen.findByTestId('locate-score-report')).toBeOnTheScreen();
    expect(getLocateScore).toHaveBeenCalledWith('Noida', 'Sector 168', expect.anything());
  });

  it('says so when the service has no score for the locality', async () => {
    (getLocateScore as jest.Mock).mockRejectedValue(
      new ApiError({ kind: 'not-found', path: 'api/reply', message: 'Unknown locality' }),
    );
    render(<LocateScoreScreen initialCity="noida" initialLocality="Sector 150" />);
    fireEvent.press(await screen.findByTestId('locate-score-submit'));
    expect(await screen.findByText('No score for this locality')).toBeOnTheScreen();
  });

  it('offers a retry when the service can’t be reached', async () => {
    (getLocateScore as jest.Mock).mockRejectedValueOnce(
      new ApiError({ kind: 'network', path: 'api/input', message: 'offline' }),
    );
    render(<LocateScoreScreen initialCity="noida" initialLocality="Sector 150" />);
    fireEvent.press(await screen.findByTestId('locate-score-submit'));
    fireEvent.press(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByTestId('locate-score-report')).toBeOnTheScreen();
  });
});
