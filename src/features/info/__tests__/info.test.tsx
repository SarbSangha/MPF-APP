import { Linking } from 'react-native';

import { APP_LINKS } from '@/config/app-links';
import { CAREERS_EMAIL } from '@/config/contact';
import { INFO_CONTENT } from '@/config/info-content.generated';
import { INSTAGRAM_URL, SOCIAL_VIDEOS } from '@/config/social';
import { analytics } from '@/lib/analytics';
import { mapIncomingLink } from '@/lib/deep-links';
import { openExternal } from '@/lib/links';
import { fireEvent, renderWithProviders, screen } from '@/test-utils/render';

import {
  AboutScreen,
  applyMailto,
  CareersScreen,
  ContactScreen,
  PrivacyScreen,
  TermsScreen,
} from '../InfoScreens';

jest.mock('@/lib/links', () => ({
  openExternal: jest.fn(() => Promise.resolve(true)),
  openLink: jest.fn(() => Promise.resolve()),
}));
const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    replace: (...args: unknown[]) => mockReplace(...args),
    back: jest.fn(),
    canGoBack: () => true,
  },
}));

const open = openExternal as jest.Mock;
const { about, careers, contact, privacy } = INFO_CONTENT;

beforeEach(() => {
  mockPush.mockReset();
  mockReplace.mockReset();
  open.mockClear();
});

describe('website links', () => {
  it('open the app pages', () => {
    expect(mapIncomingLink('https://www.mypropertyfact.in/about-us')).toBe('/about');
    expect(mapIncomingLink('https://www.mypropertyfact.in/join-our-team')).toBe('/careers');
    expect(mapIncomingLink('https://www.mypropertyfact.in/contact-us')).toBe('/contact');
    expect(mapIncomingLink('https://www.mypropertyfact.in/privacy-policy')).toBe('/privacy');
  });
});

describe('about', () => {
  it('shows the website’s story, reasons and timeline', () => {
    renderWithProviders(<AboutScreen />);
    expect(screen.getByText(about.heading)).toBeOnTheScreen();
    expect(screen.getByText(about.intro[0])).toBeOnTheScreen();
    expect(screen.getByText('Our Mission')).toBeOnTheScreen();
    expect(screen.getByText(about.why[0].title)).toBeOnTheScreen();
    expect(screen.getByText(about.timeline[0].year)).toBeOnTheScreen();
    expect(screen.getByText(about.timeline.at(-1)!.text)).toBeOnTheScreen();
  });

  it('ends with MPF’s social videos, like the website', () => {
    const track = jest.spyOn(analytics, 'track');
    renderWithProviders(<AboutScreen />);
    expect(screen.getByText('Social Feeds from MPF on Instagram')).toBeOnTheScreen();
    const video = SOCIAL_VIDEOS[2]!;
    fireEvent.press(screen.getByRole('button', { name: video.caption }));
    expect(track).toHaveBeenCalledWith({
      name: 'video_start',
      params: { videoId: video.id, source: 'about' },
    });
    expect(screen.getByTestId('video-player')).toBeOnTheScreen();
    track.mockRestore();
  });
});

describe('careers', () => {
  it('lists the open roles; a role opens with its details', () => {
    renderWithProviders(<CareersScreen />);
    expect(screen.getByText(`${careers.jobs.length} positions available`)).toBeOnTheScreen();
    for (const job of careers.jobs) expect(screen.getByText(job.title)).toBeOnTheScreen();
    const first = careers.jobs[0];
    // Details are rendered only once the role is opened
    expect(screen.queryByTestId(`job-${first.id}-apply`)).toBeNull();
    fireEvent.press(screen.getByText(first.title));
    expect(screen.getByText(first.summary)).toBeOnTheScreen();
    expect(screen.getByText(`${first.vacancies} openings`)).toBeOnTheScreen();
    expect(screen.getByText(careers.hiringSteps[0].title)).toBeOnTheScreen();
    expect(screen.getByText(careers.perks[0].title)).toBeOnTheScreen();
  });

  it('applies by email with the role in the subject, and never through the API', () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch');
    renderWithProviders(<CareersScreen />);
    const first = careers.jobs[0];
    fireEvent.press(screen.getByText(first.title));
    fireEvent.press(screen.getByTestId(`job-${first.id}-apply`));
    expect(open).toHaveBeenCalledTimes(1);
    const url = open.mock.calls[0]![0] as string;
    expect(url.startsWith(`mailto:${CAREERS_EMAIL}?subject=`)).toBe(true);
    expect(decodeURIComponent(url)).toContain(`Application: ${first.title}`);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it('builds a safe mailto for any role name', () => {
    expect(applyMailto('Sales & Marketing Lead')).toBe(
      `mailto:${CAREERS_EMAIL}?subject=Application%3A%20Sales%20%26%20Marketing%20Lead&body=${encodeURIComponent(
        'Hello,\n\nI would like to apply for the Sales & Marketing Lead role at My Property Fact.\n\nName:\nMobile number:\n\nMy resume is attached.\n',
      )}`,
    );
  });
});

describe('contact', () => {
  it('calls, opens WhatsApp, email and Maps with the website’s details', () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const track = jest.spyOn(analytics, 'track');
    renderWithProviders(<ContactScreen />);
    expect(screen.getByText(contact.address)).toBeOnTheScreen();

    fireEvent.press(screen.getByTestId('contact-call'));
    expect(openURL).toHaveBeenCalledWith(`tel:+91${contact.phone}`);
    expect(track).toHaveBeenCalledWith({ name: 'call_click', params: { source: 'contact' } });

    fireEvent.press(screen.getByTestId('contact-whatsapp'));
    expect(open.mock.calls[0]![0]).toMatch(/^https:\/\/wa\.me\/91\d{10}\?text=/);

    fireEvent.press(screen.getByTestId('contact-email'));
    expect(open).toHaveBeenCalledWith(`mailto:${contact.email}`);

    fireEvent.press(screen.getByTestId('contact-maps'));
    const maps = open.mock.calls.at(-1)![0] as string;
    expect(maps.startsWith('https://www.google.com/maps/search/?api=1&query=')).toBe(true);
    expect(decodeURIComponent(maps)).toContain(
      '7th Floor, Tower A2, Corporate Park, Sector 142, Noida',
    );
    openURL.mockRestore();
    track.mockRestore();
  });

  it('the contact form is the app’s one lead form', () => {
    renderWithProviders(<ContactScreen />);
    fireEvent.press(screen.getByTestId('contact-enquire'));
    expect(mockPush).toHaveBeenCalledWith('/enquiry?source=contact');
  });

  it('ends with MPF’s social videos and a link to its Instagram', () => {
    renderWithProviders(<ContactScreen />);
    expect(screen.getByTestId('social-contact')).toBeOnTheScreen();
    fireEvent.press(screen.getByRole('link', { name: 'Follow on Instagram' }));
    expect(open).toHaveBeenCalledWith(INSTAGRAM_URL);
  });
});

describe('privacy and terms', () => {
  it('shows every section of the website’s policy', () => {
    renderWithProviders(<PrivacyScreen />);
    expect(screen.getByText(privacy.title)).toBeOnTheScreen();
    expect(screen.getByText(privacy.updated)).toBeOnTheScreen();
    expect(privacy.sections).toHaveLength(10);
    for (const section of privacy.sections) {
      expect(screen.getByText(`${section.id}. ${section.title}`)).toBeOnTheScreen();
      expect(screen.getByText(section.content)).toBeOnTheScreen();
    }
    fireEvent.press(screen.getByTestId('privacy-contact'));
    expect(mockPush).toHaveBeenCalledWith('/contact');
  });

  it('terms are not available yet (client question 23) and point to the policy', () => {
    expect(APP_LINKS.termsEnabled).toBe(false);
    renderWithProviders(<TermsScreen />);
    expect(screen.getByText('Terms of use are not available yet')).toBeOnTheScreen();
    fireEvent.press(screen.getByRole('button', { name: 'Privacy policy' }));
    expect(mockReplace).toHaveBeenCalledWith('/privacy');
  });
});
