import { appStorage } from '@/lib/storage';

import { useCityStore } from '../city-store';

beforeEach(() => useCityStore.setState({ citySlug: null }));

describe('useCityStore', () => {
  it('stores the canonical slug of a known city', () => {
    useCityStore.getState().setCity('gurgaon');
    expect(useCityStore.getState().citySlug).toBe('gurugram');
  });

  it('ignores unknown cities', () => {
    useCityStore.getState().setCity('noida');
    useCityStore.getState().setCity('atlantis');
    expect(useCityStore.getState().citySlug).toBe('noida');
  });

  it('can be cleared', () => {
    useCityStore.getState().setCity('noida');
    useCityStore.getState().setCity(null);
    expect(useCityStore.getState().citySlug).toBeNull();
  });

  it('persists to MMKV', () => {
    useCityStore.getState().setCity('noida');
    expect(JSON.parse(appStorage.getString('mpf.city') ?? '{}').state.citySlug).toBe('noida');
  });
});
