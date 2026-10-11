import { appStorage } from '@/lib/storage';

import { MAX_RECENT_SEARCHES, useRecentSearchStore } from '../recent-search-store';

const store = () => useRecentSearchStore.getState();

beforeEach(() => useRecentSearchStore.setState({ terms: [] }));

describe('recent searches', () => {
  it('keeps the newest first, without case-insensitive duplicates', () => {
    store().add('ace');
    store().add('noida');
    store().add('  ACE ');
    expect(store().terms).toEqual(['ACE', 'noida']);
  });

  it('keeps at most 10', () => {
    for (let i = 0; i < 15; i++) store().add(`term ${i}`);
    expect(store().terms).toHaveLength(MAX_RECENT_SEARCHES);
    expect(store().terms[0]).toBe('term 14');
  });

  it('ignores one-letter searches', () => {
    store().add('a');
    expect(store().terms).toEqual([]);
  });

  it('removes one or clears all', () => {
    store().add('ace');
    store().add('noida');
    store().remove('ACE');
    expect(store().terms).toEqual(['noida']);
    store().clear();
    expect(store().terms).toEqual([]);
  });

  it('persists to MMKV', () => {
    store().add('sector 150');
    expect(JSON.parse(appStorage.getString('mpf.recent-searches') ?? '{}').state.terms).toEqual([
      'sector 150',
    ]);
  });
});
