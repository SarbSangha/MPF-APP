import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';

import detail from '@/api/__fixtures__/public-property-detail.json';
import { getOwnerListing, getOwnerListings } from '@/api/endpoints/owner-listings';
import {
  propertyListingResponseSchema,
  propertyListingsResponseSchema,
} from '@/api/schemas/property-listing';
import {
  createTestQueryClient,
  fireEvent,
  renderWithProviders,
  screen,
  settleQueries,
} from '@/test-utils/render';

import { OwnerListingScreen } from '../OwnerListingScreen';
import { OwnerListingsScreen } from '../OwnerListingsScreen';

jest.mock('@/api/endpoints/owner-listings', () => ({
  getOwnerListings: jest.fn(),
  getOwnerListing: jest.fn(),
}));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: {
    push: (href: string) => mockPush(href),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  },
}));

const base = detail.property;
const listings = [
  {
    ...base,
    id: 1,
    title: '2 BHK Apartment in Sector 16 Noida',
    city: 'Noida',
    bedrooms: 2,
    createdAt: '2026-11-01T00:00:00',
  },
  {
    ...base,
    id: 2,
    title: '1200 sq ft Office in Sector 132 Noida',
    listingType: 'Commercial',
    subType: 'Office',
    city: 'Noida',
    bedrooms: null,
    createdAt: '2026-11-03T00:00:00',
  },
  {
    ...base,
    id: 3,
    title: '4 BHK Villa in DLF 5 Gurugram',
    city: 'Gurugram',
    bedrooms: 4,
    totalPrice: null,
    createdAt: '2026-11-02T00:00:00',
  },
];

let client: QueryClient;
const render = (ui: React.ReactElement) => {
  client = createTestQueryClient();
  return renderWithProviders(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
};

beforeEach(() => {
  mockPush.mockReset();
  (getOwnerListings as jest.Mock)
    .mockReset()
    .mockResolvedValue(
      propertyListingsResponseSchema.parse({ success: true, count: 3, properties: listings }),
    );
  (getOwnerListing as jest.Mock)
    .mockReset()
    .mockResolvedValue(propertyListingResponseSchema.parse(detail));
});
afterEach(async () => {
  await settleQueries(client);
});

describe('Properties by owners (the website’s /properties)', () => {
  it('newest first, filtered by type, BHK and city; a card opens the property', async () => {
    render(<OwnerListingsScreen />);
    expect(await screen.findByText('3 properties')).toBeOnTheScreen();
    const titles = () =>
      [0, 1, 2]
        .map(
          (index) =>
            screen.queryByTestId(`owner-listing-${index}`)?.props.accessibilityLabel as
              string | undefined,
        )
        .filter(Boolean)
        .map((label) => label!.split('.')[0]);
    expect(titles()).toEqual([
      '1200 sq ft Office in Sector 132 Noida',
      '4 BHK Villa in DLF 5 Gurugram',
      '2 BHK Apartment in Sector 16 Noida',
    ]);
    fireEvent.press(screen.getByTestId('owner-type-Commercial'));
    expect(screen.getByText('1 property')).toBeOnTheScreen();
    // No BHK for commercial
    expect(screen.queryByTestId('owner-bhk-2')).toBeNull();
    fireEvent.press(screen.getByTestId('owner-type-all'));
    fireEvent.press(screen.getByTestId('owner-bhk-4'));
    expect(titles()).toEqual(['4 BHK Villa in DLF 5 Gurugram']);
    fireEvent.press(screen.getByTestId('owner-listing-0'));
    expect(mockPush).toHaveBeenCalledWith('/properties/3');
  });

  it('a city link starts filtered; no match offers to clear', async () => {
    render(<OwnerListingsScreen initial={{ city: 'Pune' }} />);
    expect(await screen.findByText('No properties match')).toBeOnTheScreen();
    fireEvent.press(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByText('3 properties')).toBeOnTheScreen();
  });

  it('a listing: price, facts, amenities and nearby places; Enquire names it; no lister contacts', async () => {
    render(<OwnerListingScreen id="177" />);
    expect(await screen.findByTestId('owner-price')).toHaveTextContent('₹ 89 L');
    expect(screen.getByText('By broker')).toBeOnTheScreen();
    expect(screen.getByText('RERA: UPRERAPRJ15192')).toBeOnTheScreen();
    expect(screen.getByText('18 of 27')).toBeOnTheScreen();
    expect(screen.getByText('1,035 sq ft')).toBeOnTheScreen();
    expect(screen.getByText('Banquet Hall')).toBeOnTheScreen();
    expect(screen.getByText(/Bus Depot/)).toBeOnTheScreen();
    // Buyers enquire through MPF: the lister's own number and email are never shown
    expect(screen.queryByText(/9811000000/)).toBeNull();
    expect(screen.queryByText(/lister@example\.in/)).toBeNull();
    fireEvent.press(screen.getByTestId('owner-enquire'));
    expect(mockPush).toHaveBeenCalledWith('/enquiry?listing=177&source=owner_listing');
  });
});
