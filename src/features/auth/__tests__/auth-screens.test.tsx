import { ToastProvider } from '@/components/ui';
import { LEADS } from '@/config/leads';
import { setAuthSession, useAuthStore } from '@/stores/auth-store';
import { useLeadStore } from '@/stores/lead-store';
import { useRecentSearchStore } from '@/stores/recent-search-store';
import { useSavedStore } from '@/stores/saved-store';
import { setupTestAuth, TEST_CODE, TEST_PHONE } from '@/test-utils/auth';
import { act, fireEvent, renderWithProviders, screen, waitFor } from '@/test-utils/render';

import { DeleteAccountScreen } from '../DeleteAccountScreen';
import { LoginScreen } from '../LoginScreen';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    replace: (...args: unknown[]) => mockReplace(...args),
    back: () => mockBack(),
    canGoBack: () => true,
  },
}));

let auth: ReturnType<typeof setupTestAuth>;
const render = (ui: React.ReactElement) => renderWithProviders(<ToastProvider>{ui}</ToastProvider>);

beforeEach(() => {
  mockPush.mockReset();
  mockReplace.mockReset();
  mockBack.mockReset();
  auth = setupTestAuth();
});
afterEach(() => {
  setAuthSession(null);
});

async function submitPhone(phone = TEST_PHONE, consent = true) {
  fireEvent.changeText(screen.getByTestId('login-phone'), phone);
  if (consent) fireEvent.press(screen.getByRole('checkbox'));
  fireEvent.press(screen.getByTestId('login-send'));
}

describe('login', () => {
  beforeEach(async () => {
    await auth.restore();
  });

  it('needs a valid number and consent before sending a code', async () => {
    const sendOtp = jest.spyOn(auth.service, 'sendOtp');
    render(<LoginScreen />);
    await submitPhone('12345', false);
    expect(await screen.findByText(/must be exactly 10 digits/)).toBeOnTheScreen();
    expect(screen.getByText('Please agree to the Privacy Policy to continue')).toBeOnTheScreen();
    expect(sendOtp).not.toHaveBeenCalled();
    expect(screen.queryByTestId('login-otp')).toBeNull();
  });

  it('signs in with the code, stores the session and closes', async () => {
    render(<LoginScreen />);
    await submitPhone();
    await screen.findByTestId('login-otp');
    expect(screen.getByText(/code sent to \+91 ••••• •2233/)).toBeOnTheScreen();
    expect(screen.getByTestId('login-mock-hint')).toHaveTextContent(new RegExp(TEST_CODE));
    fireEvent.changeText(screen.getByTestId('login-otp-input'), TEST_CODE);
    await waitFor(() => expect(useAuthStore.getState().status).toBe('signedIn'));
    expect(useAuthStore.getState().user?.phone).toBe(TEST_PHONE);
    expect(auth.stored.session?.tokens.refreshToken).toBeTruthy();
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
  });

  it('goes to the requested screen after signing in', async () => {
    render(<LoginScreen next="/post-property" />);
    await submitPhone();
    await screen.findByTestId('login-otp');
    fireEvent.changeText(screen.getByTestId('login-otp-input'), TEST_CODE);
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/post-property'));
  });

  it('a wrong code shows the error and stays signed out', async () => {
    render(<LoginScreen />);
    await submitPhone();
    await screen.findByTestId('login-otp');
    fireEvent.changeText(screen.getByTestId('login-otp-input'), '0000');
    expect(await screen.findByTestId('login-otp-error')).toHaveTextContent(
      'Invalid code. Please try again.',
    );
    expect(useAuthStore.getState().status).toBe('signedOut');
    expect(auth.stored.session).toBeNull();
  });

  it('an expired code asks for a new one, and the new code signs in', async () => {
    render(<LoginScreen />);
    await submitPhone();
    await screen.findByTestId('login-otp');
    auth.clock.now += LEADS.otpTtlSeconds * 1000 + 1;
    fireEvent.changeText(screen.getByTestId('login-otp-input'), TEST_CODE);
    expect(await screen.findByTestId('login-otp-error')).toHaveTextContent(/expired/i);
    // The 30 s countdown is on the device clock; move it on
    const realNow = Date.now;
    jest.spyOn(Date, 'now').mockImplementation(() => realNow() + 31_000);
    fireEvent.press(await screen.findByText('Send a new code'));
    await waitFor(() => expect(screen.queryByTestId('login-otp-error')).toBeNull());
    fireEvent.changeText(screen.getByTestId('login-otp-input'), TEST_CODE);
    await waitFor(() => expect(useAuthStore.getState().status).toBe('signedIn'));
    jest.restoreAllMocks();
  });

  it('resend is on a countdown first', async () => {
    render(<LoginScreen />);
    await submitPhone();
    await screen.findByTestId('login-otp');
    expect(await screen.findByTestId('login-resend-timer')).toHaveTextContent(
      /Resend code in \d+s/,
    );
    expect(screen.queryByTestId('login-resend')).toBeNull();
  });

  it('change number goes back to the form; continue as guest closes', async () => {
    render(<LoginScreen />);
    await submitPhone();
    await screen.findByTestId('login-otp');
    fireEvent.press(screen.getByTestId('login-change-number'));
    expect(screen.getByTestId('login-form')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('login-guest'));
    expect(mockBack).toHaveBeenCalled();
    expect(useAuthStore.getState().status).toBe('signedOut');
  });

  it('the privacy policy link opens the policy', async () => {
    render(<LoginScreen />);
    fireEvent.press(screen.getByRole('link', { name: 'Privacy Policy' }));
    expect(mockPush).toHaveBeenCalledWith('/privacy');
  });
});

describe('delete account', () => {
  it('signed out: explains and offers login', async () => {
    await auth.restore();
    render(<DeleteAccountScreen />);
    expect(screen.getByText('Sign in to delete your account')).toBeOnTheScreen();
    fireEvent.press(screen.getByText('Login'));
    expect(mockPush).toHaveBeenCalledWith('/login');
  });

  it('explains what is deleted, confirms with a code, then clears the account and the phone', async () => {
    await auth.signIn({ name: 'Asha Rao', email: '' });
    act(() => {
      useSavedStore.setState({
        projects: [{ slug: 'ace-hanei', name: 'ACE Hanei', savedAt: 1 } as never],
      });
      useRecentSearchStore.setState({ terms: ['noida'] } as never);
      useLeadStore.setState({
        profile: { name: 'Asha Rao', phone: TEST_PHONE, email: '' },
        pending: {},
      });
    });
    render(<DeleteAccountScreen />);
    expect(screen.getByText('Your saved projects')).toBeOnTheScreen();
    expect(screen.getByText('What we keep')).toBeOnTheScreen();

    fireEvent.press(screen.getByTestId('delete-send'));
    await screen.findByTestId('delete-otp');
    // A wrong code deletes nothing
    fireEvent.changeText(screen.getByTestId('delete-otp-input'), '0000');
    expect(await screen.findByTestId('delete-otp-error')).toBeOnTheScreen();
    expect(auth.backend.account(TEST_PHONE)).toBeDefined();

    fireEvent.changeText(screen.getByTestId('delete-otp-input'), TEST_CODE);
    expect(await screen.findByText('Your account was deleted')).toBeOnTheScreen();
    expect(auth.backend.account(TEST_PHONE)).toBeUndefined();
    expect(auth.stored.session).toBeNull();
    expect(useAuthStore.getState().status).toBe('signedOut');
    expect(useSavedStore.getState().projects).toEqual([]);
    expect(useRecentSearchStore.getState().terms).toEqual([]);
    expect(useLeadStore.getState().profile).toBeNull();

    fireEvent.press(screen.getByText('Back to Home'));
    expect(mockReplace).toHaveBeenCalledWith('/');
  });

  it('cancel goes back without sending a code', async () => {
    await auth.signIn();
    const sendOtp = jest.spyOn(auth.service, 'sendOtp');
    render(<DeleteAccountScreen />);
    fireEvent.press(screen.getByTestId('delete-cancel'));
    expect(mockBack).toHaveBeenCalled();
    expect(sendOtp).not.toHaveBeenCalled();
  });
});
