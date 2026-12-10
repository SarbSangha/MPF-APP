import { ToastProvider } from '@/components/ui';
import { FEATURES } from '@/config/features';
import { setAuthSession, useAuthStore } from '@/stores/auth-store';
import { useEnquiryStore } from '@/stores/enquiry-store';
import { useLeadStore } from '@/stores/lead-store';
import { useRecentViewedStore } from '@/stores/recent-viewed-store';
import { useSavedStore } from '@/stores/saved-store';
import { useVerifiedPhoneStore } from '@/stores/verified-phone-store';
import { setupTestAuth, TEST_PHONE } from '@/test-utils/auth';
import { act, fireEvent, renderWithProviders, screen, waitFor } from '@/test-utils/render';

import { EditProfileScreen, profileSchema } from '../EditProfileScreen';
import { initials, ProfileScreen } from '../ProfileScreen';

const mockPush = jest.fn();
const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    replace: jest.fn(),
    back: () => mockBack(),
    canGoBack: () => true,
  },
}));

let auth: ReturnType<typeof setupTestAuth>;
const render = (ui: React.ReactElement) => renderWithProviders(<ToastProvider>{ui}</ToastProvider>);
const project = (slug: string) => ({ slug, name: slug, savedAt: 1 }) as never;

beforeEach(() => {
  mockPush.mockReset();
  mockBack.mockReset();
  auth = setupTestAuth();
  act(() => {
    useSavedStore.setState({ projects: [] });
    useEnquiryStore.setState({ sent: [] });
    useLeadStore.setState({ profile: null, pending: {} });
  });
});
afterEach(() => {
  setAuthSession(null);
  jest.restoreAllMocks();
});

describe('profile', () => {
  it('shows a skeleton until the session is read', () => {
    render(<ProfileScreen />);
    expect(screen.queryByTestId('profile-guest')).toBeNull();
    expect(screen.queryByTestId('profile-user')).toBeNull();
  });

  it('signed out: benefits, Login, Blog and Settings', async () => {
    await act(async () => void (await auth.restore()));
    render(<ProfileScreen />);
    expect(screen.getByText('Sign in to My Property Fact')).toBeOnTheScreen();
    expect(screen.getByText('Keep your saved projects on every phone you use')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('profile-login'));
    expect(mockPush).toHaveBeenCalledWith('/login');
    fireEvent.press(screen.getByTestId('profile-settings'));
    expect(mockPush).toHaveBeenCalledWith('/settings');
    fireEvent.press(screen.getByTestId('profile-blog'));
    expect(mockPush).toHaveBeenCalledWith('/blog');
    expect(screen.queryByTestId('profile-logout')).toBeNull();
    expect(screen.queryByTestId('profile-delete')).toBeNull();
  });

  it('signed in: name, phone, saved count and every row', async () => {
    await act(async () => auth.signIn({ name: 'Asha Rao', email: 'asha.rao@gmail.com' }));
    act(() => useSavedStore.setState({ projects: [project('a'), project('b')] }));
    render(<ProfileScreen />);
    expect(screen.getByTestId('profile-name')).toHaveTextContent('Asha Rao');
    expect(screen.getByTestId('profile-phone')).toHaveTextContent('+91 98110 22233');
    expect(screen.getByText('AR')).toBeOnTheScreen();
    expect(screen.getByText('asha.rao@gmail.com')).toBeOnTheScreen();
    expect(screen.getByLabelText('Saved projects, 2 projects')).toBeOnTheScreen();
    // No placeholder rows: My enquiries is a real screen
    expect(screen.queryByText('Coming soon')).toBeNull();
    fireEvent.press(screen.getByTestId('profile-enquiries'));
    expect(mockPush).toHaveBeenCalledWith('/my-enquiries');

    fireEvent.press(screen.getByTestId('profile-edit'));
    expect(mockPush).toHaveBeenCalledWith('/edit-profile');
    fireEvent.press(screen.getByTestId('profile-saved'));
    expect(mockPush).toHaveBeenCalledWith('/saved');
    fireEvent.press(screen.getByTestId('profile-listings'));
    expect(mockPush).toHaveBeenCalledWith('/post-property');
    fireEvent.press(screen.getByTestId('profile-blog'));
    expect(mockPush).toHaveBeenCalledWith('/blog');
    // Delete account is one tap from Profile (two taps from anywhere with the tab bar)
    fireEvent.press(screen.getByTestId('profile-delete'));
    expect(mockPush).toHaveBeenCalledWith('/delete-account');
  });

  it('My enquiries shows how many are sent or waiting, signed in or not', async () => {
    await act(async () => void (await auth.restore()));
    act(() => {
      useEnquiryStore.getState().add({
        kind: 'enquiry',
        projectSlug: 'ace-hanei',
        projectName: 'ACE Hanei',
        purpose: 'site-visit',
        plan: null,
        sentAt: 1,
      });
    });
    render(<ProfileScreen />);
    expect(screen.getByLabelText('My enquiries, 1')).toBeOnTheScreen();
    act(() => {
      useLeadStore.setState({
        profile: null,
        pending: { general: { input: { kind: 'enquiry' } as never, savedAt: 2 } },
      });
    });
    expect(screen.getByLabelText('My enquiries, 1 waiting to send')).toBeOnTheScreen();
  });

  it('a new account without a name asks for one', async () => {
    await act(async () => auth.signIn());
    render(<ProfileScreen />);
    expect(screen.getByTestId('profile-name')).toHaveTextContent('Add your name');
  });

  it('log out asks first, then clears the session and everything user-specific', async () => {
    await act(async () => auth.signIn({ name: 'Asha Rao', email: '' }));
    act(() => {
      useSavedStore.setState({ projects: [project('a')] });
      useRecentViewedStore.setState({ projects: [project('a')] });
      useLeadStore.setState({
        profile: { name: 'Asha Rao', phone: TEST_PHONE, email: '' },
        pending: {},
      });
    });
    render(<ProfileScreen />);
    // The app's own confirmation sheet (themed), not the system alert
    fireEvent.press(screen.getByTestId('profile-logout'));
    expect(screen.getByText('Log out?')).toBeOnTheScreen();
    // Nothing happens until the user confirms; Cancel keeps the session
    fireEvent.press(screen.getByTestId('logout-cancel'));
    expect(useAuthStore.getState().status).toBe('signedIn');
    expect(useSavedStore.getState().projects).toHaveLength(1);

    fireEvent.press(screen.getByTestId('logout-confirm'));
    await waitFor(() => expect(useAuthStore.getState().status).toBe('signedOut'));
    expect(auth.stored.session).toBeNull();
    expect(useSavedStore.getState().projects).toEqual([]);
    expect(useRecentViewedStore.getState().projects).toEqual([]);
    expect(useLeadStore.getState().profile).toBeNull();
    expect(await screen.findByTestId('profile-guest')).toBeOnTheScreen();
    // The account itself is kept: logging in again finds it
    expect(auth.backend.account(TEST_PHONE)?.name).toBe('Asha Rao');
  });
});

describe('the More tab (store build, no accounts)', () => {
  beforeEach(() => {
    FEATURES.accounts = false;
  });
  afterEach(() => {
    FEATURES.accounts = true;
    act(() => useVerifiedPhoneStore.setState({ phone: null }));
  });

  it('not logged in: a card to log in with the number', () => {
    act(() => useVerifiedPhoneStore.setState({ phone: null }));
    render(<ProfileScreen />);
    fireEvent.press(screen.getByTestId('profile-verify-phone'));
    expect(mockPush).toHaveBeenCalledWith('/welcome');
  });

  it('logged in (welcome screen or before a call): the number shows; Change logs out', () => {
    act(() => useVerifiedPhoneStore.getState().setVerified('9811022233'));
    render(<ProfileScreen />);
    expect(screen.getByTestId('profile-verified-phone')).toHaveTextContent('+91 98110 22233');
    expect(screen.getByText('Verified number')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('profile-change-number'));
    expect(useVerifiedPhoneStore.getState().phone).toBeNull();
    expect(mockPush).toHaveBeenCalledWith('/welcome');
  });
});

describe('edit profile', () => {
  it('validates with the lead-form rules', () => {
    expect(profileSchema.safeParse({ name: 'Asha Rao', email: '' }).success).toBe(true);
    expect(profileSchema.safeParse({ name: 'A', email: '' }).success).toBe(false);
    expect(profileSchema.safeParse({ name: 'Asha Rao', email: 'nope' }).success).toBe(false);
  });

  it('saves the name and email to the account and goes back', async () => {
    await act(async () => auth.signIn());
    render(<EditProfileScreen />);
    expect(screen.getByTestId('edit-phone').props.editable).toBe(false);
    fireEvent.changeText(screen.getByTestId('edit-name'), 'Asha Rao');
    fireEvent.changeText(screen.getByTestId('edit-email'), 'asha.rao@gmail.com');
    fireEvent.press(screen.getByTestId('edit-save'));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(useAuthStore.getState().user).toMatchObject({
      name: 'Asha Rao',
      email: 'asha.rao@gmail.com',
    });
    expect(auth.stored.session?.user.name).toBe('Asha Rao');
  });

  it('shows field errors and saves nothing', async () => {
    await act(async () => auth.signIn());
    const update = jest.spyOn(auth.service, 'updateProfile');
    render(<EditProfileScreen />);
    fireEvent.changeText(screen.getByTestId('edit-name'), 'A');
    fireEvent.changeText(screen.getByTestId('edit-email'), 'nope');
    fireEvent.press(screen.getByTestId('edit-save'));
    expect(await screen.findByText('Name must be at least 2 characters')).toBeOnTheScreen();
    expect(screen.getByText('Please enter a valid email address')).toBeOnTheScreen();
    expect(update).not.toHaveBeenCalled();
  });

  it('signed out: asks to sign in', async () => {
    await act(async () => void (await auth.restore()));
    render(<EditProfileScreen />);
    expect(screen.getByText('Sign in to edit your profile.')).toBeOnTheScreen();
  });

  it('the initials helper', () => {
    expect(initials('asha rao')).toBe('AR');
    expect(initials(' Madonna ')).toBe('M');
    expect(initials('a b c')).toBe('AB');
    expect(initials('')).toBe('');
  });
});
