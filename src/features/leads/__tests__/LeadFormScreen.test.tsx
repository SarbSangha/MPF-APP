import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { Linking } from 'react-native';

import projectDetail from '@/api/__fixtures__/project-detail.json';
import { getProjectDetail } from '@/api/endpoints/projects';
import { MockLeadService, setLeadService } from '@/api/leads';
import { projectDetailSchema } from '@/api/schemas/project';
import { LEADS } from '@/config/leads';
import { analytics } from '@/lib/analytics';
import { useEnquiryStore } from '@/stores/enquiry-store';
import { useLeadStore } from '@/stores/lead-store';
import {
  act,
  createTestQueryClient,
  fireEvent,
  renderWithProviders,
  screen,
  settleQueries,
  waitFor,
} from '@/test-utils/render';

import { LeadFormScreen, type LeadFormScreenProps } from '../LeadFormScreen';

jest.mock('@/api/endpoints/projects', () => ({
  ...jest.requireActual('@/api/endpoints/projects'),
  getProjectDetail: jest.fn(),
}));
const mockBack = jest.fn();
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: {
    back: (...args: unknown[]) => mockBack(...args),
    push: (...args: unknown[]) => mockPush(...args),
    replace: jest.fn(),
    canGoBack: () => true,
  },
}));

const detail = projectDetailSchema.parse(projectDetail);
let client: QueryClient;
let service: MockLeadService;
let track: jest.SpyInstance;
const openURL = jest.spyOn(Linking, 'openURL');

function renderForm(props: Partial<LeadFormScreenProps> = {}) {
  client = createTestQueryClient();
  return renderWithProviders(
    <QueryClientProvider client={client}>
      <LeadFormScreen kind="enquiry" projectSlug="ace-hanei" source="project_sticky" {...props} />
    </QueryClientProvider>,
  );
}

async function fillAndSubmit({
  name = 'Ravi Kumar',
  phone = '9811022233',
  email = 'ravi.kumar@gmail.com',
  consent = true,
} = {}) {
  await screen.findByTestId('lead-form');
  if (name !== null) fireEvent.changeText(screen.getByTestId('lead-name'), name);
  fireEvent.changeText(screen.getByTestId('lead-phone'), phone);
  if (email !== null) fireEvent.changeText(screen.getByTestId('lead-email'), email);
  if (consent) fireEvent.press(screen.getByRole('checkbox'));
  fireEvent.press(screen.getByTestId('lead-submit'));
}

async function enterCode(code: string) {
  await screen.findByTestId('lead-otp');
  fireEvent.changeText(screen.getByTestId('lead-otp-input'), code);
}

beforeEach(() => {
  useEnquiryStore.setState({ sent: [] });
  (getProjectDetail as jest.Mock).mockReset().mockResolvedValue(detail);
  service = new MockLeadService({ appEnv: 'development', sleep: async () => {}, latencyMs: 0 });
  setLeadService(service);
  useLeadStore.setState({ profile: null, pending: {} });
  mockBack.mockReset();
  mockPush.mockReset();
  openURL.mockReset().mockResolvedValue(true);
  track = jest.spyOn(analytics, 'track');
  track.mockClear();
});

afterEach(async () => {
  await settleQueries(client);
  setLeadService(null);
});

describe('lead form', () => {
  it('shows the project and website copy, and records lead_form_open', async () => {
    renderForm({ plan: '3 BHK', purpose: 'quotation' });
    expect(await screen.findByRole('header', { name: 'ACE Hanei' })).toBeOnTheScreen();
    expect(screen.getByText('Floor plan: 3 BHK')).toBeOnTheScreen();
    expect(screen.getByTestId('lead-purpose-quotation').props.accessibilityState).toEqual({
      checked: true,
    });
    expect(
      screen.getByText('Ready to help — we usually respond within one business day.'),
    ).toBeOnTheScreen();
    expect(track).toHaveBeenCalledWith({
      name: 'lead_form_open',
      params: {
        kind: 'enquiry',
        source: 'project_sticky',
        purpose: 'quotation',
        projectSlug: 'ace-hanei',
        plan: '3 BHK',
        mode: 'direct',
      },
    });
  });

  it('the Privacy Policy is its own link, outside the consent checkbox (TalkBack can open it)', async () => {
    renderForm({});
    fireEvent.press(await screen.findByRole('button', { name: 'Read the Privacy Policy' }));
    expect(mockPush).toHaveBeenCalledWith('/privacy');
  });

  it('validates with the website rules and requires consent; nothing is sent', async () => {
    const send = jest.spyOn(service, 'sendOtp');
    renderForm();
    await fillAndSubmit({
      name: 'Test User',
      phone: '9876543210',
      email: 'test@gmail.com',
      consent: false,
    });
    expect(await screen.findByText('Please enter a valid name')).toBeOnTheScreen();
    expect(screen.getByText('Please enter a valid phone number')).toBeOnTheScreen();
    expect(screen.getByText('Please enter a valid email address')).toBeOnTheScreen();
    expect(screen.getByText('Please agree to be contacted so we can reply')).toBeOnTheScreen();
    expect(send).not.toHaveBeenCalled();
  });

  it('email is optional when the setting says so', async () => {
    const original = LEADS.emailRequired;
    (LEADS as { emailRequired: boolean }).emailRequired = false;
    try {
      renderForm();
      expect(await screen.findByText('Email address (optional)')).toBeOnTheScreen();
      await fillAndSubmit({ email: '' });
      expect(await screen.findByTestId('lead-otp')).toBeOnTheScreen();
    } finally {
      (LEADS as { emailRequired: boolean }).emailRequired = original;
    }
  });

  it('full flow: OTP (masked number), auto-verify, success; details remembered; no personal data in analytics', async () => {
    renderForm();
    await fillAndSubmit();
    await screen.findByTestId('lead-otp');
    expect(screen.getByText(/\+91 ••••• •2233/)).toBeOnTheScreen();
    expect(await screen.findByText('Resend code in 30s')).toBeOnTheScreen();
    await enterCode(LEADS.mockOtpCode);
    expect(await screen.findByText('Thank you, Ravi!')).toBeOnTheScreen();
    expect(service.submitted).toHaveLength(1);
    expect(service.submitted[0]).toMatchObject({ name: 'Ravi Kumar', phone: '9811022233' });
    // My enquiries: what and when, never who
    const sent = useEnquiryStore.getState().sent;
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ kind: 'enquiry', projectSlug: 'ace-hanei' });
    expect(JSON.stringify(sent)).not.toMatch(/Ravi|9811022233|gmail/);
    expect(useLeadStore.getState().profile).toEqual({
      name: 'Ravi Kumar',
      phone: '9811022233',
      email: 'ravi.kumar@gmail.com',
    });
    const names = track.mock.calls.map((call) => call[0].name);
    expect(names).toEqual(
      expect.arrayContaining(['lead_otp_sent', 'lead_otp_verified', 'generate_lead']),
    );
    expect(JSON.stringify(track.mock.calls)).not.toMatch(/Ravi|9811022233|gmail/);
    fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    expect(mockBack).toHaveBeenCalled();
  });

  it('wrong code: error, boxes cleared, the right code then works', async () => {
    renderForm();
    await fillAndSubmit();
    await enterCode('1111');
    expect(await screen.findByText('Invalid code. Please try again.')).toBeOnTheScreen();
    await enterCode(LEADS.mockOtpCode);
    expect(await screen.findByTestId('lead-success')).toBeOnTheScreen();
  });

  it('pre-fills from the last lead and can clear it', async () => {
    useLeadStore.setState({
      profile: { name: 'Asha Rao', phone: '9811022244', email: 'asha.rao@gmail.com' },
    });
    renderForm();
    await screen.findByTestId('lead-form');
    expect(screen.getByTestId('lead-name')).toHaveDisplayValue('Asha Rao');
    expect(screen.getByTestId('lead-phone')).toHaveDisplayValue('9811022244');
    fireEvent.press(screen.getByRole('button', { name: 'Not you? Clear my details' }));
    expect(screen.getByTestId('lead-name')).toHaveDisplayValue('');
    expect(useLeadStore.getState().profile).toBeNull();
  });

  it('offline: keeps the lead as a draft, retry sends it and clears the draft', async () => {
    service.nextOutcome = 'offline';
    renderForm();
    await fillAndSubmit();
    await enterCode(LEADS.mockOtpCode);
    expect(await screen.findByText('You’re offline')).toBeOnTheScreen();
    expect(useLeadStore.getState().pending['ace-hanei']?.input).toMatchObject({
      name: 'Ravi Kumar',
      phone: '9811022233',
    });
    expect(track).toHaveBeenCalledWith({
      name: 'lead_error',
      params: expect.objectContaining({ stage: 'submit', error: 'network' }),
    });
    fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByTestId('lead-success')).toBeOnTheScreen();
    expect(useLeadStore.getState().pending).toEqual({});
  });

  it('a saved draft is restored when the form opens again', async () => {
    useLeadStore.setState({
      pending: {
        'ace-hanei': {
          savedAt: 1,
          input: {
            kind: 'enquiry',
            name: 'Ravi Kumar',
            phone: '9811022233',
            email: 'ravi.kumar@gmail.com',
            message: 'Evening',
            purpose: 'site-visit',
          },
        },
      },
    });
    renderForm();
    expect(
      await screen.findByText('Your unsent enquiry was restored. Check it and send again.'),
    ).toBeOnTheScreen();
    expect(screen.getByTestId('lead-message')).toHaveDisplayValue('Evening');
  });

  it('server error: message and retry; one submission at a time', async () => {
    service.nextOutcome = 'server-error';
    const submit = jest.spyOn(service, 'submit');
    renderForm();
    await fillAndSubmit();
    await enterCode(LEADS.mockOtpCode);
    expect(await screen.findByText('Your enquiry wasn’t sent')).toBeOnTheScreen();
    const retry = screen.getByRole('button', { name: 'Try again' });
    await act(async () => {
      fireEvent.press(retry);
      fireEvent.press(retry);
    });
    await screen.findByTestId('lead-success');
    expect(submit).toHaveBeenCalledTimes(2); // the failed one + one retry, not two
    expect(service.submitted).toHaveLength(1);
  });

  it('Expert Advice (website mode): phone only, OTP, then WhatsApp with the website message', async () => {
    renderForm({ kind: 'expert-advice', source: 'project_expert_advice' });
    await screen.findByTestId('lead-form');
    expect(screen.queryByTestId('lead-name')).toBeNull();
    expect(screen.queryByTestId('lead-email')).toBeNull();
    fireEvent.changeText(screen.getByTestId('lead-phone'), '9811022233');
    fireEvent.press(screen.getByRole('checkbox'));
    fireEvent.press(screen.getByRole('button', { name: 'Send code' }));
    await enterCode(LEADS.mockOtpCode);
    await screen.findByTestId('lead-success');
    expect(service.submitted[0]).toMatchObject({ name: 'Expert Advice', whatsapp: '9811022233' });
    await waitFor(() =>
      expect(openURL).toHaveBeenCalledWith(
        `https://wa.me/918920024793?text=${encodeURIComponent(
          "Hi, I'm interested in ACE Hanei and would like expert property advice. Project link: https://www.mypropertyfact.in/ace-hanei",
        )}`,
      ),
    );
  });
});
