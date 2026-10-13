import { readdirSync } from 'node:fs';
import { join } from 'node:path';

import { useCityStore } from '../city-store';
import { useLeadStore } from '../lead-store';
import { useRecentSearchStore } from '../recent-search-store';
import { useRecentViewedStore } from '../recent-viewed-store';
import { useSavedStore } from '../saved-store';
import { clearUserData } from '../user-data';

const project = { slug: 'ace-hanei', name: 'ACE Hanei' } as never;

describe('clearUserData', () => {
  it('removes everything that belongs to the user and keeps device settings', () => {
    useSavedStore.getState().toggle(project);
    useRecentViewedStore.setState({ projects: [project] });
    useRecentSearchStore.setState({ terms: ['noida'] } as never);
    useLeadStore.setState({
      profile: { name: 'Asha Rao', phone: '9811022233', email: '' },
      pending: { general: { input: {} as never, savedAt: 1 } },
    });
    useCityStore.setState({ citySlug: 'noida' });

    clearUserData();

    expect(useSavedStore.getState().projects).toEqual([]);
    expect(useRecentViewedStore.getState().projects).toEqual([]);
    expect(useRecentSearchStore.getState().terms).toEqual([]);
    expect(useLeadStore.getState().profile).toBeNull();
    expect(useLeadStore.getState().pending).toEqual({});
    expect(useCityStore.getState().citySlug).toBe('noida');
  });

  it('every store is either cleared here or listed as not user data', () => {
    // A new store must be added to clearUserData (or to this list, with a reason in user-data.ts)
    const notUserData = ['city-store.ts', 'auth-store.ts'];
    const helpers = ['mmkv-storage.ts', 'project-snapshot.ts', 'user-data.ts'];
    const cleared = [
      'lead-store.ts',
      'recent-search-store.ts',
      'recent-viewed-store.ts',
      'saved-store.ts',
    ];
    const files = readdirSync(join(__dirname, '..')).filter((file) => file.endsWith('.ts'));
    expect(files.sort()).toEqual([...notUserData, ...helpers, ...cleared].sort());
  });
});
