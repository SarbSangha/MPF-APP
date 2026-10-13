import { useEnquiryStore } from '@/stores/enquiry-store';
import { useLeadStore } from '@/stores/lead-store';
import { act, fireEvent, renderWithProviders, screen } from '@/test-utils/render';

import { enquiryRows, formatEnquiryDate, MyEnquiriesScreen } from '../MyEnquiriesScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: () => true,
  },
}));

const AT = new Date(2026, 9, 13, 10, 0).getTime();
const project = {
  id: 1,
  slug: 'ace-hanei',
  name: 'ACE Hanei',
  city: 'Noida',
  locality: null,
  builder: null,
};

beforeEach(() => {
  mockPush.mockReset();
  act(() => {
    useEnquiryStore.setState({ sent: [] });
    useLeadStore.setState({ profile: null, pending: {} });
  });
});

function seed() {
  act(() => {
    useEnquiryStore.getState().add({
      kind: 'enquiry',
      projectSlug: 'ace-hanei',
      projectName: 'ACE Hanei',
      purpose: 'site-visit',
      plan: null,
      sentAt: AT,
    });
    useEnquiryStore.getState().add({
      kind: 'enquiry',
      projectSlug: null,
      projectName: null,
      purpose: null,
      plan: null,
      sentAt: AT + 1000,
    });
    useLeadStore.setState({
      profile: null,
      pending: {
        'eldeco-7-peaks-residences': {
          savedAt: AT + 2000,
          input: {
            kind: 'enquiry',
            name: 'Asha Rao',
            phone: '9811022233',
            email: '',
            message: '',
            plan: '3 BHK',
            project: { ...project, slug: 'eldeco-7-peaks-residences', name: 'Eldeco 7 Peaks' },
          },
        },
      },
    });
  });
}

describe('my enquiries', () => {
  it('empty state with a way to browse projects', () => {
    renderWithProviders(<MyEnquiriesScreen />);
    expect(screen.getByText('No enquiries yet')).toBeOnTheScreen();
    fireEvent.press(screen.getByText('Browse projects'));
    expect(mockPush).toHaveBeenCalledWith('/projects/all');
  });

  it('lists waiting enquiries first, then sent ones newest first, with purpose, date and status', () => {
    seed();
    renderWithProviders(<MyEnquiriesScreen />);
    expect(screen.getByTestId('enquiry-0')).toHaveTextContent(/Eldeco 7 Peaks/);
    expect(screen.getByTestId('enquiry-0')).toHaveTextContent(/Waiting to send/);
    expect(screen.getByTestId('enquiry-0')).toHaveTextContent(/Price for 3 BHK · 13 Oct 2026/);
    expect(screen.getByTestId('enquiry-1')).toHaveTextContent(/General enquiry/);
    expect(screen.getByTestId('enquiry-1')).toHaveTextContent(/Request a callback/);
    expect(screen.getByTestId('enquiry-2')).toHaveTextContent(/ACE Hanei/);
    expect(screen.getByTestId('enquiry-2')).toHaveTextContent(/Book a Site Visit · 13 Oct 2026/);
    expect(screen.getByTestId('enquiry-2')).toHaveTextContent(/Sent/);
    // Contact details are never shown or stored in the list
    expect(screen.queryByText(/9811022233/)).toBeNull();
    expect(JSON.stringify(useEnquiryStore.getState().sent)).not.toContain('9811022233');
  });

  it('a waiting enquiry reopens its form; a sent one opens the project', () => {
    seed();
    renderWithProviders(<MyEnquiriesScreen />);
    fireEvent.press(screen.getByTestId('enquiry-0'));
    expect(mockPush).toHaveBeenCalledWith(
      '/enquiry?project=eldeco-7-peaks-residences&source=my_enquiries',
    );
    fireEvent.press(screen.getByTestId('enquiry-2'));
    expect(mockPush).toHaveBeenCalledWith('/project/ace-hanei');
  });

  it('rows and dates', () => {
    expect(formatEnquiryDate(AT)).toBe('13 Oct 2026');
    expect(enquiryRows([], {})).toEqual([]);
  });

  it('keeps at most 100 sent enquiries', () => {
    act(() => {
      for (let i = 0; i < 105; i += 1) {
        useEnquiryStore.getState().add({
          kind: 'enquiry',
          projectSlug: null,
          projectName: null,
          purpose: null,
          plan: null,
          sentAt: i,
        });
      }
    });
    expect(useEnquiryStore.getState().sent).toHaveLength(100);
    expect(useEnquiryStore.getState().sent[0]!.sentAt).toBe(104);
  });
});
