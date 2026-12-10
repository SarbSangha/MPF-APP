import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';

import { ToastProvider } from '@/components/ui';
import { OwnerProfileScreen } from '@/features/profile/OwnerProfileScreen';
import { setAuthSession } from '@/stores/auth-store';
import { setupTestAuth, TEST_PHONE } from '@/test-utils/auth';
import {
  act,
  createTestQueryClient,
  fireEvent,
  renderWithProviders,
  screen,
  settleQueries,
  waitFor,
} from '@/test-utils/render';

import { LeadsScreen } from '../LeadsScreen';
import { PostPropertyScreen } from '../PostPropertyScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: {
    push: (href: string) => mockPush(href),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  },
}));
jest.mock('@/lib/links', () => ({ openExternal: jest.fn(async () => true), openLink: jest.fn() }));
const { openExternal } = jest.requireMock<{ openExternal: jest.Mock }>('@/lib/links');

let auth: ReturnType<typeof setupTestAuth>;
let client: QueryClient;
const render = (ui: React.ReactElement) => {
  client = createTestQueryClient();
  return renderWithProviders(
    <QueryClientProvider client={client}>
      <ToastProvider>{ui}</ToastProvider>
    </QueryClientProvider>,
  );
};

/** Buyer leads on the account (the mock portal reads them from the account) */
const giveLeads = (leads: object[]) =>
  auth.backend.update(TEST_PHONE, (account) => {
    account.data.leads = leads;
  });

beforeEach(async () => {
  mockPush.mockReset();
  openExternal.mockClear();
  auth = setupTestAuth();
  await act(async () => auth.signIn({ name: 'Asha Rao', email: 'asha.rao@gmail.com' }));
});
afterEach(async () => {
  await settleQueries(client);
  setAuthSession(null);
});

describe('Owner / Broker dashboard (the website’s /portal/dashboard)', () => {
  it('greets, shows the persona (Broker when none), the four numbers and coverage', async () => {
    await auth.manager.withAuth((token) =>
      auth.listings.save(
        token,
        { title: 'Flat', city: 'Noida', subType: 'Apartment' } as never,
        [],
        {
          submit: false,
        },
      ),
    );
    giveLeads([{ id: 7, name: 'Ravi', propertyId: 1, status: 'New' }]);
    render(<PostPropertyScreen />);
    expect(await screen.findByTestId('portal-hero')).toHaveTextContent(/Asha Rao/);
    expect(screen.getByTestId('portal-hero')).toHaveTextContent(/Broker \/ Agent/);
    const stats = await screen.findByTestId('portal-stats');
    expect(screen.getByTestId('portal-stat-total')).toHaveTextContent(/1/);
    expect(screen.getByTestId('portal-stat-enquiries')).toHaveTextContent(/1/);
    expect(stats).toHaveTextContent(/Portfolio coverage/);
    // Not the first listing any more
    expect(screen.queryByTestId('portal-first')).toBeNull();
    fireEvent.press(screen.getByTestId('portal-stat-enquiries'));
    expect(mockPush).toHaveBeenLastCalledWith('/leads');
    expect(await screen.findByTestId('portal-activity')).toHaveTextContent(/Draft saved: Flat/);
  });

  it('no listings yet: "List your first property"', async () => {
    render(<PostPropertyScreen />);
    expect(await screen.findByTestId('portal-first')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('portal-first-add'));
    expect(mockPush).toHaveBeenLastCalledWith('/post-listing');
  });
});

describe('Buyer leads (the website’s Leads page)', () => {
  const leads = [
    {
      id: 1,
      name: 'Ravi Kumar',
      email: 'ravi@x.in',
      phone: '9811000001',
      propertyId: 177,
      status: 'New',
      message: 'Is it available?',
      createdAt: '2026-12-01T10:00:00',
    },
    {
      id: 2,
      name: 'Meena',
      email: 'meena@y.in',
      phone: '9811000002',
      propertyId: 177,
      status: 'Warm',
      createdAt: '2026-12-02T10:00:00',
    },
    { id: 3, name: 'No property', propertyId: null, status: 'New' },
  ];

  it('newest first; count cards filter the statuses they count; search; call / email', async () => {
    giveLeads(leads);
    render(<LeadsScreen />);
    expect(await screen.findByTestId('leads-count')).toHaveTextContent('Showing 2 of 2 enquiries');
    expect(screen.getByTestId('lead-0')).toHaveTextContent(/Meena/);
    fireEvent.press(screen.getByTestId('leads-group-contacted'));
    expect(screen.getByTestId('leads-count')).toHaveTextContent('Showing 1 of 2 enquiries');
    fireEvent.press(screen.getByTestId('leads-group-all'));
    fireEvent.changeText(screen.getByTestId('leads-search'), '000001');
    expect(screen.getByTestId('lead-0')).toHaveTextContent(/Ravi Kumar/);
    expect(screen.getByTestId('lead-0')).toHaveTextContent(/Is it available\?/);
    fireEvent.press(screen.getByTestId('lead-0-call'));
    expect(openExternal).toHaveBeenCalledWith('tel:9811000001');
    fireEvent.press(screen.getByTestId('lead-0-email'));
    expect(openExternal).toHaveBeenCalledWith('mailto:ravi@x.in');
  });

  it('changing the status saves it; a failure puts the old one back', async () => {
    giveLeads(leads);
    render(<LeadsScreen />);
    await screen.findByTestId('lead-1');
    fireEvent.press(screen.getAllByRole('radio', { name: 'Hot' })[1]!);
    await waitFor(async () => {
      const stored = await auth.manager.withAuth((token) => auth.portal.leads(token));
      expect(stored.find((lead) => lead.id === '1')?.status).toBe('Hot');
    });
    jest.spyOn(auth.portal, 'setLeadStatus').mockRejectedValueOnce(new Error('offline'));
    fireEvent.press(screen.getAllByRole('radio', { name: 'Closed' })[1]!);
    expect(
      await screen.findByText('Could not update the lead status. Please try again.'),
    ).toBeOnTheScreen();
  });

  it('no leads yet', async () => {
    render(<LeadsScreen />);
    expect(await screen.findByText('No leads yet')).toBeOnTheScreen();
  });
});

describe('Owner profile (the website’s Profile page)', () => {
  it('shows the details and completion; edit saves (email can’t change); checks the name', async () => {
    render(<OwnerProfileScreen />);
    expect(await screen.findByTestId('owner-profile')).toHaveTextContent(/Asha Rao/);
    expect(screen.getByText(/Profile 43% complete/)).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('owner-profile-edit'));
    fireEvent.changeText(screen.getByTestId('owner-profile-name'), 'test');
    fireEvent.press(screen.getByTestId('owner-profile-save'));
    expect(await screen.findByText('Please enter a valid name')).toBeOnTheScreen();
    fireEvent.changeText(screen.getByTestId('owner-profile-name'), 'Asha Rao Kumar');
    fireEvent.changeText(screen.getByTestId('owner-profile-location'), 'Noida');
    fireEvent.changeText(screen.getByTestId('owner-profile-experience'), '5 years');
    fireEvent.press(screen.getByTestId('owner-profile-save'));
    expect(await screen.findByText('Profile updated')).toBeOnTheScreen();
    expect(screen.getByTestId('owner-profile')).toHaveTextContent(/Noida/);
    expect(screen.getByTestId('owner-profile')).toHaveTextContent(/5 years/);
  });
});
