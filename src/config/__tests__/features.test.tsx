import DeleteAccountRoute from '@/app/delete-account';
import EditProfileRoute from '@/app/edit-profile';
import LoginRoute from '@/app/login';
import NotificationsRoute from '@/app/notifications';
import PostListingRoute from '@/app/post-listing';
import PostPropertyTab from '@/app/(tabs)/post-property';
import { blockedPermissions, PRODUCTION_SCOPE } from '../../../app.config';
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

describe('release scope (browse + enquire + owner posting since 4 Dec 2026)', () => {
  it('production has owner accounts and Post Property, not push; other builds keep everything', () => {
    expect(FEATURES_BY_ENV.production).toEqual({
      accounts: true,
      postProperty: true,
      push: false,
    });
    expect(FEATURES_BY_ENV.staging).toEqual({ accounts: true, postProperty: true, push: true });
    expect(FEATURES_BY_ENV.development).toEqual({ accounts: true, postProperty: true, push: true });
  });

  it('app.config blocks the permissions of every feature production leaves out', () => {
    expect(PRODUCTION_SCOPE).toEqual({
      postProperty: FEATURES_BY_ENV.production.postProperty,
      push: FEATURES_BY_ENV.production.push,
    });
    const production = blockedPermissions('production');
    expect(production).toEqual(
      expect.arrayContaining([
        'android.permission.RECORD_AUDIO',
        'android.permission.READ_MEDIA_IMAGES',
        'android.permission.POST_NOTIFICATIONS',
      ]),
    );
    // Post Property's "Take photo"; the gallery is the system photo picker (no permission)
    expect(production).not.toContain('android.permission.CAMERA');
    expect(blockedPermissions('staging')).not.toContain('android.permission.CAMERA');
    expect(blockedPermissions('development')).toEqual(['android.permission.RECORD_AUDIO']);
  });

  describe('with the production scope', () => {
    beforeEach(() => {
      jest.replaceProperty(FEATURES, 'accounts', false);
      jest.replaceProperty(FEATURES, 'postProperty', false);
      jest.replaceProperty(FEATURES, 'push', false);
      mockRedirect.mockReset();
    });

    it('the Profile tab is "More": saved, enquiries, calculators, blog, settings; no login', () => {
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
        'profile-blog',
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
    ])('(a build without accounts or posting) a link to %s lands on Home', (_name, Route) => {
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
