import DeleteAccountRoute from '@/app/delete-account';
import EditProfileRoute from '@/app/edit-profile';
import LoginRoute from '@/app/login';
import NotificationsRoute from '@/app/notifications';
import PostListingRoute from '@/app/post-listing';
import PostPropertyTab from '@/app/(tabs)/post-property';
import { ToastProvider } from '@/components/ui';
import { FEATURES, FEATURES_BY_ENV } from '@/config/features';
import { ProfileScreen } from '@/features/profile/ProfileScreen';
import { useAuthStore } from '@/stores/auth-store';
import { suggestPushPermission, usePushStore } from '@/stores/push-sync';
import { act, renderWithProviders, screen } from '@/test-utils/render';

const mockRedirect = jest.fn();
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({}),
  Redirect: ({ href }: { href: string }) => {
    mockRedirect(href);
    return null;
  },
}));

afterEach(() => jest.restoreAllMocks());

describe('release scope (v1.0 = browse + enquire)', () => {
  it('production leaves out accounts, Post Property and push; other builds keep them', () => {
    expect(FEATURES_BY_ENV.production).toEqual({
      accounts: false,
      postProperty: false,
      push: false,
    });
    expect(FEATURES_BY_ENV.staging).toEqual({ accounts: true, postProperty: true, push: true });
    expect(FEATURES_BY_ENV.development).toEqual({ accounts: true, postProperty: true, push: true });
  });

  describe('with the production scope', () => {
    beforeEach(() => {
      jest.replaceProperty(FEATURES, 'accounts', false);
      jest.replaceProperty(FEATURES, 'postProperty', false);
      jest.replaceProperty(FEATURES, 'push', false);
      mockRedirect.mockReset();
    });

    it('the Profile tab is "More": saved, enquiries, calculators, settings; no login', () => {
      act(() => useAuthStore.setState({ status: 'signedOut', user: null }));
      renderWithProviders(
        <ToastProvider>
          <ProfileScreen />
        </ToastProvider>,
      );
      expect(screen.getByTestId('profile-more')).toBeOnTheScreen();
      expect(screen.getByText('More')).toBeOnTheScreen();
      for (const id of [
        'profile-saved',
        'profile-enquiries',
        'profile-calculators',
        'profile-settings',
      ]) {
        expect(screen.getByTestId(id)).toBeOnTheScreen();
      }
      expect(screen.queryByTestId('profile-login')).toBeNull();
      expect(screen.queryByTestId('profile-delete')).toBeNull();
    });

    it.each([
      ['login', LoginRoute],
      ['edit-profile', EditProfileRoute],
      ['delete-account', DeleteAccountRoute],
      ['post-listing', PostListingRoute],
      ['post-property tab', PostPropertyTab],
      ['notifications', NotificationsRoute],
    ])('a link to %s lands on Home', (_name, Route) => {
      renderWithProviders(<Route />);
      expect(mockRedirect).toHaveBeenCalledWith('/');
    });

    it('never asks for notification permission', async () => {
      act(() => usePushStore.setState({ promptSeen: false, promptRequested: false }));
      await suggestPushPermission();
      expect(usePushStore.getState().promptRequested).toBe(false);
    });
  });
});
