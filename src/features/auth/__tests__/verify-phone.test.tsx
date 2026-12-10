import { LeadError, setLeadService, type LeadService } from '@/api/leads';
import { FEATURES } from '@/config/features';
import { opensContent } from '@/features/shell/WelcomeGate';
import { analytics } from '@/lib/analytics';
import { setAuthSession, useAuthStore } from '@/stores/auth-store';
import { setAfterVerify, useVerifiedPhoneStore } from '@/stores/verified-phone-store';
import { setupTestAuth, TEST_CODE, TEST_PHONE } from '@/test-utils/auth';
import { act, fireEvent, renderWithProviders, screen, waitFor } from '@/test-utils/render';

import { VerifyPhoneScreen } from '../VerifyPhoneScreen';
import { WelcomeScreen } from '../WelcomeScreen';

const mockReplace = jest.fn();
const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  router: {
    replace: (href: string) => mockReplace(href),
    back: () => mockBack(),
    push: jest.fn(),
    canGoBack: () => true,
  },
}));

const CODE = '2468';
const sendOtp = jest.fn(async (_phone: string) => undefined);
const verifyOtp = jest.fn(async (_phone: string, code: string) => {
  if (code !== CODE) throw new LeadError('invalid-code', 'Invalid code. Please try again.');
  return { token: 'verified' };
});
const fakeService: LeadService = {
  kind: 'api',
  otpSource: 'website',
  sendOtp,
  verifyOtp,
  submit: jest.fn(),
  tokenForVerifiedPhone: () => ({ token: 't' }),
};

let accounts: boolean;
beforeEach(() => {
  mockReplace.mockReset();
  mockBack.mockReset();
  sendOtp.mockClear();
  verifyOtp.mockClear();
  setLeadService(fakeService);
  useVerifiedPhoneStore.setState({ phone: null, verifiedAt: null, welcomeDone: false });
  // The store build (no accounts): the lead service's SMS code. Accounts builds: see below
  accounts = FEATURES.accounts;
  FEATURES.accounts = false;
});
afterEach(() => {
  setLeadService(null);
  FEATURES.accounts = accounts;
});

function enterNumber(phone = '9811022233', consent = true) {
  fireEvent.changeText(screen.getByTestId('verify-phone'), phone);
  if (consent) fireEvent.press(screen.getByRole('checkbox'));
  fireEvent.press(screen.getByTestId('verify-send'));
}

describe('welcome (first launch)', () => {
  it('phone number and consent, then the SMS code: verified, remembered, on to Home', async () => {
    const track = jest.spyOn(analytics, 'track');
    renderWithProviders(<WelcomeScreen />);
    expect(screen.getByText('Login to get started')).toBeOnTheScreen();
    enterNumber();
    await waitFor(() => expect(sendOtp).toHaveBeenCalledWith('9811022233'));
    fireEvent.changeText(await screen.findByTestId('verify-otp-input'), CODE);
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(useVerifiedPhoneStore.getState()).toMatchObject({
      phone: '9811022233',
      welcomeDone: true,
    });
    expect(track).toHaveBeenCalledWith({
      name: 'phone_verify',
      params: { step: 'verified', reason: 'welcome' },
    });
    track.mockRestore();
  });

  it('needs a valid number and consent before texting a code', async () => {
    renderWithProviders(<WelcomeScreen />);
    enterNumber('12345', false);
    expect(await screen.findByText(/must be exactly 10 digits/)).toBeOnTheScreen();
    expect(screen.getByText('Please agree so we can contact you')).toBeOnTheScreen();
    expect(sendOtp).not.toHaveBeenCalled();
  });

  it('a wrong code stays on the code step', async () => {
    renderWithProviders(<WelcomeScreen />);
    enterNumber();
    fireEvent.changeText(await screen.findByTestId('verify-otp-input'), '0000');
    expect(await screen.findByText('Invalid code. Please try again.')).toBeOnTheScreen();
    expect(useVerifiedPhoneStore.getState().phone).toBeNull();
  });

  it('"Do it later" goes back and isn’t shown again; nothing is verified', () => {
    renderWithProviders(<WelcomeScreen />);
    fireEvent.press(screen.getByRole('button', { name: 'Do it later' }));
    expect(mockBack).toHaveBeenCalled();
    expect(useVerifiedPhoneStore.getState()).toMatchObject({ phone: null, welcomeDone: true });
  });
});

describe('builds with accounts: every login is the same login', () => {
  let auth: ReturnType<typeof setupTestAuth>;
  beforeEach(async () => {
    FEATURES.accounts = true;
    auth = setupTestAuth();
    await auth.restore();
  });
  afterEach(() => {
    setAuthSession(null);
  });

  it('the welcome screen signs in to the account, so Profile shows the number', async () => {
    renderWithProviders(<WelcomeScreen />);
    enterNumber(TEST_PHONE);
    fireEvent.changeText(await screen.findByTestId('verify-otp-input'), TEST_CODE);
    await waitFor(() => expect(useAuthStore.getState().status).toBe('signedIn'));
    expect(useAuthStore.getState().user?.phone).toBe(TEST_PHONE);
    expect(useVerifiedPhoneStore.getState().phone).toBe(TEST_PHONE);
    // The lead service's own code isn't used for the account login
    expect(sendOtp).not.toHaveBeenCalled();
  });

  it('Profile → Login also counts as verified for Call / WhatsApp; logout forgets it', async () => {
    await auth.signIn();
    expect(useVerifiedPhoneStore.getState().phone).toBe(TEST_PHONE);
    await act(() => auth.manager.signOut());
    expect(useVerifiedPhoneStore.getState().phone).toBeNull();
  });
});

describe('verify before Call / WhatsApp', () => {
  it('after the code, closes and lets the call go ahead', async () => {
    const call = jest.fn();
    setAfterVerify(call);
    renderWithProviders(<VerifyPhoneScreen reason="call" />);
    expect(screen.getByText('Verify your number to call')).toBeOnTheScreen();
    enterNumber();
    fireEvent.changeText(await screen.findByTestId('verify-otp-input'), CODE);
    await waitFor(() => expect(call).toHaveBeenCalled());
    expect(mockBack).toHaveBeenCalled();
  });

  it('"Not now" closes without calling', () => {
    const call = jest.fn();
    setAfterVerify(call);
    renderWithProviders(<VerifyPhoneScreen reason="whatsapp" />);
    fireEvent.press(screen.getByRole('button', { name: 'Not now' }));
    expect(mockBack).toHaveBeenCalled();
    expect(call).not.toHaveBeenCalled();
  });
});

describe('opensContent (no welcome screen over a link)', () => {
  it.each([
    [null, false],
    ['', false],
    ['exp+my-property-fact://expo-development-client/?url=http%3A%2F%2Flocalhost', false],
    ['mypropertyfact://', false],
    ['https://mypropertyfact.in/', false],
    ['https://mypropertyfact.in/?utm_source=x', false],
    ['https://mypropertyfact.in/ace-hanei', true],
    ['mypropertyfact://project/ace-hanei', true],
    ['mypropertyfact-dev://locate-score?city=noida', true],
  ])('%s → %s', (url, expected) => {
    expect(opensContent(url)).toBe(expected);
  });
});
