import { appStorage } from '@/lib/storage';

import { MAX_RECENTLY_VIEWED, useRecentViewedStore } from '../recent-viewed-store';
import { useSavedStore } from '../saved-store';

const project = (slug: string) => ({
  slug,
  name: slug.toUpperCase(),
  image: null,
  locality: 'Sector 150, Noida',
  price: '1.2',
});

beforeEach(() => {
  useSavedStore.setState({ projects: [] });
  useRecentViewedStore.setState({ projects: [] });
});

describe('saved projects', () => {
  it('toggles, newest first, and reports the new state', () => {
    const saved = () => useSavedStore.getState();
    expect(saved().toggle(project('a'))).toBe(true);
    expect(saved().toggle(project('b'))).toBe(true);
    expect(saved().projects.map((p) => p.slug)).toEqual(['b', 'a']);
    expect(saved().toggle(project('a'))).toBe(false);
    expect(saved().projects.map((p) => p.slug)).toEqual(['b']);
    saved().remove('b');
    expect(saved().projects).toEqual([]);
  });

  it('persists to MMKV', () => {
    useSavedStore.getState().toggle(project('ace-hanei'));
    expect(appStorage.getString('mpf.saved-projects')).toContain('ace-hanei');
  });
});

describe('recently viewed', () => {
  it('moves a re-opened project to the front without duplicates', () => {
    const recent = () => useRecentViewedStore.getState();
    recent().add(project('a'));
    recent().add(project('b'));
    recent().add(project('a'));
    expect(recent().projects.map((p) => p.slug)).toEqual(['a', 'b']);
  });

  it('keeps the last 20', () => {
    for (let i = 0; i < 25; i++) useRecentViewedStore.getState().add(project(`p${i}`));
    const { projects } = useRecentViewedStore.getState();
    expect(projects).toHaveLength(MAX_RECENTLY_VIEWED);
    expect(projects[0]?.slug).toBe('p24');
    expect(projects.at(-1)?.slug).toBe('p5');
    expect(appStorage.getString('mpf.recently-viewed')).toContain('p24');
  });
});
