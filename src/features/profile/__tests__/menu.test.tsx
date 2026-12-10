import { FEATURES } from '@/config/features';
import { useVerifiedPhoneStore } from '@/stores/verified-phone-store';
import { fireEvent, renderWithProviders, screen, within } from '@/test-utils/render';

import { MenuScreen } from '../MenuScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: { push: (href: string) => mockPush(href), back: jest.fn(), canGoBack: () => true },
}));

let saved: typeof FEATURES;
beforeEach(() => {
  mockPush.mockReset();
  saved = { ...FEATURES };
  useVerifiedPhoneStore.setState({ phone: null, verifiedAt: null });
});
afterEach(() => {
  Object.assign(FEATURES, saved);
});

describe('Menu tab', () => {
  it('opens on Buy Residential; a tile opens the listing with that filter', () => {
    renderWithProviders(<MenuScreen />);
    expect(screen.getByText('All categories')).toBeOnTheScreen();
    expect(
      screen.getByRole('tab', { name: 'Buy Residential' }).props.accessibilityState,
    ).toMatchObject({
      selected: true,
    });
    fireEvent.press(screen.getByRole('link', { name: '3 BHK' }));
    expect(mockPush).toHaveBeenLastCalledWith('/projects/residential?bhk=3-bhk');
    fireEvent.press(screen.getByRole('link', { name: 'MPF Shorts' }));
    expect(mockPush).toHaveBeenLastCalledWith('/shorts');
    fireEvent.press(screen.getByRole('link', { name: 'Homes by owners & brokers' }));
    expect(mockPush).toHaveBeenLastCalledWith('/properties?type=Residential');
  });

  it('the rail switches section: commercial types, cities, tools', () => {
    renderWithProviders(<MenuScreen />);
    fireEvent.press(screen.getByRole('tab', { name: 'Buy Commercial' }));
    fireEvent.press(screen.getByRole('link', { name: 'SCO Plots' }));
    expect(mockPush).toHaveBeenLastCalledWith('/projects/commercial?config=sco-plots');
    fireEvent.press(screen.getByRole('tab', { name: 'Cities' }));
    fireEvent.press(screen.getAllByRole('link', { name: 'Noida' })[0]!);
    expect(mockPush).toHaveBeenLastCalledWith('/city/noida');
    // Every city, not just the popular ones: search by name or state
    expect(screen.getByText('All cities A–Z')).toBeOnTheScreen();
    fireEvent.changeText(screen.getByTestId('menu-city-search'), 'luck');
    expect(screen.getByText('Matching cities')).toBeOnTheScreen();
    fireEvent.press(screen.getByRole('link', { name: 'Lucknow' }));
    expect(mockPush).toHaveBeenLastCalledWith('/city/lucknow');
    expect(screen.queryByRole('link', { name: 'Gurugram' })).toBeNull();
    fireEvent.changeText(screen.getByTestId('menu-city-search'), 'zzz');
    expect(screen.getByText('No city matches “zzz”')).toBeOnTheScreen();
    fireEvent.press(screen.getByRole('tab', { name: 'Tools & Blogs' }));
    fireEvent.press(screen.getByRole('link', { name: 'Locate Score' }));
    expect(mockPush).toHaveBeenLastCalledWith('/locate-score');
  });

  it('Activity & Support: who’s using the app, shortlisted, contacted, help (store build)', () => {
    FEATURES.accounts = false;
    FEATURES.postProperty = false;
    useVerifiedPhoneStore.setState({ phone: '9811022233', verifiedAt: 1 });
    renderWithProviders(<MenuScreen />);
    expect(screen.queryByRole('tab', { name: /Post Property/ })).toBeNull();
    fireEvent.press(screen.getByRole('tab', { name: 'Profile & Settings' }));
    const pane = within(screen.getByTestId('menu-pane-account'));
    expect(pane.getByTestId('profile-verified-phone')).toHaveTextContent('+91 98110 22233');
    fireEvent.press(pane.getByRole('link', { name: 'Shortlisted' }));
    expect(mockPush).toHaveBeenLastCalledWith('/saved');
    fireEvent.press(pane.getByRole('link', { name: 'Contacted' }));
    expect(mockPush).toHaveBeenLastCalledWith('/my-enquiries');
    fireEvent.press(pane.getByRole('link', { name: 'Customer Service' }));
    expect(mockPush).toHaveBeenLastCalledWith('/contact');
    expect(pane.queryByRole('link', { name: 'Manage Profile' })).toBeNull();
  });

  it('Post Property (FREE) where the feature is on', () => {
    FEATURES.postProperty = true;
    renderWithProviders(<MenuScreen />);
    fireEvent.press(screen.getByRole('tab', { name: 'Post Property, FREE' }));
    fireEvent.press(screen.getByRole('link', { name: 'Post Property' }));
    expect(mockPush).toHaveBeenLastCalledWith('/post-listing');
    fireEvent.press(screen.getByRole('link', { name: 'My listings' }));
    expect(mockPush).toHaveBeenLastCalledWith('/post-property');
  });
});
