import { readdirSync } from 'node:fs';
import { join } from 'node:path';

import { EMPTY_LISTING } from '@/api/domain/post-property';

import { useCityStore } from '../city-store';
import { useEnquiryStore } from '../enquiry-store';
import { useListingDraftStore } from '../listing-draft-store';
import { useLeadStore } from '../lead-store';
import { useRecentSearchStore } from '../recent-search-store';
import { useRecentViewedStore } from '../recent-viewed-store';
import { useSavedStore } from '../saved-store';
import { clearUserData } from '../user-data';
import { useVerifiedPhoneStore } from '../verified-phone-store';

const project = { slug: 'ace-hanei', name: 'ACE Hanei' } as never;

describe('clearUserData', () => {
  it('removes everything that belongs to the user and keeps device settings', () => {
    useSavedStore.getState().toggle(project);
    useRecentViewedStore.setState({ projects: [project] });
    useVerifiedPhoneStore.getState().setVerified('9811022233');
    useVerifiedPhoneStore.getState().recordContactLead('ace-hanei:call');
    useRecentSearchStore.setState({ terms: ['noida'] } as never);
    useLeadStore.setState({
      profile: { name: 'Asha Rao', phone: '9811022233', email: '' },
      pending: { general: { input: {} as never, savedAt: 1 } },
    });
    useCityStore.setState({ citySlug: 'noida' });
    useEnquiryStore.getState().add({
      kind: 'enquiry',
      projectSlug: 'ace-hanei',
      projectName: 'ACE Hanei',
      purpose: null,
      plan: null,
      sentAt: 1,
    });
    useListingDraftStore.getState().save({ ...EMPTY_LISTING, projectName: 'Draft' }, 2);

    clearUserData();

    expect(useSavedStore.getState().projects).toEqual([]);
    expect(useRecentViewedStore.getState().projects).toEqual([]);
    expect(useRecentSearchStore.getState().terms).toEqual([]);
    expect(useLeadStore.getState().profile).toBeNull();
    expect(useLeadStore.getState().pending).toEqual({});
    expect(useEnquiryStore.getState().sent).toEqual([]);
    expect(useListingDraftStore.getState().draft).toBeNull();
    expect(useCityStore.getState().citySlug).toBe('noida');
    // The verified number goes; the welcome screen stays answered (not shown again)
    expect(useVerifiedPhoneStore.getState()).toMatchObject({
      phone: null,
      contactLeads: {},
      welcomeDone: true,
    });
  });

  it('every store is either cleared here or listed as not user data', () => {
    // A new store must be added to clearUserData (or to this list, with a reason in user-data.ts)
    const notUserData = ['city-store.ts', 'auth-store.ts', 'settings-store.ts'];
    const helpers = ['mmkv-storage.ts', 'project-snapshot.ts', 'saved-sync.ts', 'user-data.ts'];
    const cleared = [
      'enquiry-store.ts',
      'lead-store.ts',
      'listing-draft-store.ts',
      'push-sync.ts',
      'recent-search-store.ts',
      'recent-viewed-store.ts',
      'saved-store.ts',
      'verified-phone-store.ts',
    ];
    const files = readdirSync(join(__dirname, '..')).filter((file) => file.endsWith('.ts'));
    expect(files.sort()).toEqual([...notUserData, ...helpers, ...cleared].sort());
  });
});
