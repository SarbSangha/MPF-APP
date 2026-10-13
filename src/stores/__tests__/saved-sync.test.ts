import type { MockSavedService, SavedItem } from '@/api/saved';
import { setAuthSession } from '@/stores/auth-store';
import { setupTestAuth, TEST_CODE, TEST_PHONE } from '@/test-utils/auth';

import { hasUnsyncedSaved, pushSaved, setSavedService } from '../saved-sync';
import { useSavedStore } from '../saved-store';

const item = (slug: string, savedAt: number): SavedItem => ({
  slug,
  name: slug,
  image: null,
  locality: null,
  price: null,
  savedAt,
});

let auth: ReturnType<typeof setupTestAuth>;
let service: MockSavedService;

/** What the mock account holds */
const onAccount = () =>
  ((auth.backend.account(TEST_PHONE)?.data.saved as SavedItem[] | undefined) ?? []).map(
    (entry) => entry.slug,
  );

beforeEach(() => {
  jest.useFakeTimers();
  useSavedStore.setState({ projects: [] });
  auth = setupTestAuth();
  service = auth.saved;
});
afterEach(() => {
  jest.useRealTimers();
  setAuthSession(null);
  setSavedService(null);
});

async function signIn() {
  await auth.manager.restore();
  await auth.manager.sendOtp(TEST_PHONE);
  await auth.manager.signIn(TEST_PHONE, TEST_CODE);
}

describe('saved-project sync', () => {
  it('login adds guest saves to the account and brings the account list to the phone', async () => {
    // The account already has a project from another phone
    await signIn();
    useSavedStore.setState({ projects: [item('from-account', 10)] });
    await pushSaved(auth.manager);
    await auth.manager.signOut();
    expect(useSavedStore.getState().projects).toEqual([]);

    // Saved as a guest, then signs in
    useSavedStore.setState({ projects: [item('guest-save', 20)] });
    auth.clock.now += 60_000;
    await signIn();
    expect(useSavedStore.getState().projects.map((entry) => entry.slug)).toEqual([
      'guest-save',
      'from-account',
    ]);
    expect(onAccount()).toEqual(['guest-save', 'from-account']);
    expect(hasUnsyncedSaved()).toBe(false);
  });

  it('saving and removing while signed in reaches the account shortly after', async () => {
    await signIn();
    useSavedStore.getState().toggle(item('a', 1));
    expect(hasUnsyncedSaved()).toBe(true);
    await jest.advanceTimersByTimeAsync(1000);
    expect(onAccount()).toEqual(['a']);
    expect(hasUnsyncedSaved()).toBe(false);

    useSavedStore.getState().remove('a');
    await jest.advanceTimersByTimeAsync(1000);
    expect(onAccount()).toEqual([]);
  });

  it('several quick changes are sent once', async () => {
    await signIn();
    const replace = jest.spyOn(service, 'replace');
    useSavedStore.getState().toggle(item('a', 1));
    useSavedStore.getState().toggle(item('b', 2));
    useSavedStore.getState().toggle(item('c', 3));
    await jest.advanceTimersByTimeAsync(1000);
    expect(replace).toHaveBeenCalledTimes(1);
    expect(onAccount()).toEqual(['c', 'b', 'a']);
  });

  it('nothing is sent while signed out', async () => {
    await auth.manager.restore();
    const replace = jest.spyOn(service, 'replace');
    useSavedStore.getState().toggle(item('a', 1));
    await jest.advanceTimersByTimeAsync(1000);
    expect(replace).not.toHaveBeenCalled();
    expect(hasUnsyncedSaved()).toBe(false);
  });

  it('logout clears the phone but never empties the account', async () => {
    await signIn();
    useSavedStore.getState().toggle(item('a', 1));
    await jest.advanceTimersByTimeAsync(1000);
    await auth.manager.signOut();
    await jest.advanceTimersByTimeAsync(1000);
    expect(useSavedStore.getState().projects).toEqual([]);
    expect(onAccount()).toEqual(['a']);

    auth.clock.now += 60_000;
    await signIn();
    expect(useSavedStore.getState().projects.map((entry) => entry.slug)).toEqual(['a']);
  });

  it('a failed sync is remembered and sent later', async () => {
    await signIn();
    jest.spyOn(service, 'replace').mockRejectedValueOnce(new Error('offline'));
    useSavedStore.getState().toggle(item('a', 1));
    await jest.advanceTimersByTimeAsync(1000);
    expect(onAccount()).toEqual([]);
    expect(hasUnsyncedSaved()).toBe(true);
    expect(await pushSaved(auth.manager)).toBe(true);
    expect(onAccount()).toEqual(['a']);
    expect(hasUnsyncedSaved()).toBe(false);
  });
});
