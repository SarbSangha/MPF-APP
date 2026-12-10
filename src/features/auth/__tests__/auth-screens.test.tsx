import { AuthError } from '@/api/auth';
import { setLeadService } from '@/api/leads';
import { AUTH } from '@/config/auth';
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
  // "Already have an account? Login" (the screen opens on the new-account steps)
  if (screen.queryByTestId('login-existing')) fireEvent.press(screen.getByTestId('login-existing'));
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

  it('change number goes back to the form; "Create an account" goes to the first step', async () => {
    render(<LoginScreen />);
    await submitPhone();
    await screen.findByTestId('login-otp');
    fireEvent.press(screen.getByTestId('login-change-number'));
    expect(screen.getByTestId('login-form')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('login-create'));
    expect(screen.getByTestId('login-persona')).toBeOnTheScreen();
    expect(useAuthStore.getState().status).toBe('signedOut');
  });

  it('the privacy policy link opens the policy', async () => {
    render(<LoginScreen />);
    fireEvent.press(screen.getByTestId('login-existing'));
    fireEvent.press(screen.getByRole('link', { name: 'Privacy Policy' }));
    expect(mockPush).toHaveBeenCalledWith('/privacy');
  });
});

describe('owner / broker sign-up (the website’s Post a Property, 3 steps)', () => {
  beforeEach(async () => {
    await auth.restore();
  });

  it('Owner or Broker → name, email, mobile → code: the account has the persona', async () => {
    render(<LoginScreen next="/post-listing" />);
    expect(screen.getByTestId('login-step')).toHaveTextContent('Step 1 of 3');
    // Continue waits for a choice
    expect(screen.getByTestId('login-persona-continue')).toBeDisabled();
    fireEvent.press(screen.getByRole('radio', { name: /Broker \/ Agent/ }));
    fireEvent.press(screen.getByTestId('login-persona-continue'));
    expect(screen.getByTestId('login-step')).toHaveTextContent('Step 2 of 3');
    fireEvent.changeText(screen.getByTestId('login-name'), 'Asha Rao');
    fireEvent.changeText(screen.getByTestId('login-email'), 'asha.rao@gmail.com');
    fireEvent.changeText(screen.getByTestId('login-phone'), TEST_PHONE);
    fireEvent.press(screen.getByRole('checkbox'));
    fireEvent.press(screen.getByTestId('login-send'));
    await screen.findByTestId('login-otp');
    expect(screen.getByTestId('login-step')).toHaveTextContent('Step 3 of 3');
    fireEvent.changeText(screen.getByTestId('login-otp-input'), TEST_CODE);
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/post-listing'));
    expect(useAuthStore.getState().user).toMatchObject({
      name: 'Asha Rao',
      email: 'asha.rao@gmail.com',
      userType: 'BROKER',
    });
  });

  it('step 2 checks the website’s rules before sending a code', async () => {
    const sendOtp = jest.spyOn(auth.service, 'sendOtp');
    render(<LoginScreen />);
    fireEvent.press(screen.getByRole('radio', { name: /Property Owner/ }));
    fireEvent.press(screen.getByTestId('login-persona-continue'));
    fireEvent.changeText(screen.getByTestId('login-name'), 'test');
    fireEvent.changeText(screen.getByTestId('login-email'), 'x@mailinator.com');
    fireEvent.press(screen.getByTestId('login-send'));
    expect(await screen.findByText('Please enter a valid name')).toBeOnTheScreen();
    expect(screen.getByText('Please enter a valid email address')).toBeOnTheScreen();
    expect(sendOtp).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId('login-change-role'));
    expect(screen.getByTestId('login-persona')).toBeOnTheScreen();
  });

  it('login with a number that has no account offers to create one', async () => {
    jest
      .spyOn(auth.service, 'verifyOtp')
      .mockRejectedValueOnce(new AuthError('account-not-found', 'No account'));
    render(<LoginScreen />);
    await submitPhone();
    await screen.findByTestId('login-otp');
    fireEvent.changeText(screen.getByTestId('login-otp-input'), TEST_CODE);
    expect(await screen.findByText('No account with this number')).toBeOnTheScreen();
    fireEvent.press(screen.getByRole('button', { name: 'Create an account' }));
    expect(screen.getByTestId('login-persona')).toBeOnTheScreen();
    expect(useAuthStore.getState().status).toBe('signedOut');
  });
});

describe('delete account', () => {
  it('real owner / broker accounts: a deletion request to the team, then signed out here', async () => {
    const realAccounts = jest.replaceProperty(AUTH, 'service', 'api');
    const submit = jest.fn(async () => ({ reference: 'r1' }));
    setLeadService({
      kind: 'api',
      otpSource: 'website',
      sendOtp: jest.fn(),
      verifyOtp: jest.fn(),
      submit,
      tokenForVerifiedPhone: () => ({ token: 'verified' }),
    } as never);
    await auth.signIn({ name: 'Asha Rao', email: 'asha.rao@gmail.com' });
    render(<DeleteAccountScreen />);
    expect(screen.getByText(/We’ll send your request to our team/)).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('delete-send'));
    expect(await screen.findByText('Deletion requested')).toBeOnTheScreen();
    expect(submit).toHaveBeenCalledWith(
      expect.objectContaining({
        enquiryFrom: 'App - Account deletion request',
        phone: TEST_PHONE,
        email: 'asha.rao@gmail.com',
        message: expect.stringMatching(/delete the owner \/ broker account .*Asha Rao/),
      }),
      'verified',
    );
    expect(useAuthStore.getState().status).toBe('signedOut');
    // No code was sent: the request is the confirmation
    expect(screen.queryByTestId('delete-otp')).toBeNull();
    setLeadService(null);
    realAccounts.restore();
  });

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
