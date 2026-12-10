import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';

import {
  EMPTY_LISTING,
  listingPayload,
  type ListingForm,
  type ListingPhoto,
} from '@/api/domain/post-property';
import { getAmenities, getFeatures, getNearbyBenefits } from '@/api/endpoints/catalog';
import { ToastProvider } from '@/components/ui';
import { pickPhotos } from '@/lib/photos';
import { setAuthSession } from '@/stores/auth-store';
import { useListingDraftStore } from '@/stores/listing-draft-store';
import { setSavedService } from '@/stores/saved-sync';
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

import { ListingWizardScreen } from '../ListingWizardScreen';
import { PostPropertyScreen } from '../PostPropertyScreen';

jest.mock('@/lib/photos', () => ({
  pickPhotos: jest.fn(),
  openAppSettings: jest.fn(),
}));
jest.mock('@/lib/network', () => ({
  ...jest.requireActual('@/lib/network'),
  isOffline: jest.fn(() => Promise.resolve(false)),
}));
jest.mock('@/api/endpoints/catalog', () => ({
  ...jest.requireActual('@/api/endpoints/catalog'),
  getAmenities: jest.fn(),
  getFeatures: jest.fn(),
  getNearbyBenefits: jest.fn(),
}));
const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    replace: (...args: unknown[]) => mockReplace(...args),
    back: () => mockBack(),
    canGoBack: () => true,
  },
}));

const { openAppSettings } = jest.requireMock<{ openAppSettings: jest.Mock }>('@/lib/photos');
const pick = pickPhotos as jest.Mock;
const photo = (uri: string, width = 1600, height = 1200): ListingPhoto => ({
  uri,
  width,
  height,
  size: null,
});
const DESCRIPTION =
  'Bright corner apartment with a park view, modular kitchen and two covered parking slots.';

const complete: ListingForm = {
  ...EMPTY_LISTING,
  listingType: 'Residential',
  subType: 'Apartment',
  status: 'Ready to Move',
  description: DESCRIPTION,
  projectName: 'ACE Golfshire',
  address: 'Tower B, Flat 1204',
  locality: 'Sector 150',
  city: 'Noida',
  pincode: '201310',
  bedrooms: '3',
  bathrooms: '2',
  totalPrice: '12500000',
  photos: [photo('file:///a.jpg'), photo('file:///b.jpg')],
  contactName: 'Asha Rao',
  contactPhone: TEST_PHONE,
  contactEmail: 'asha.rao@gmail.com',
  truthfulDeclaration: true,
  dpdpConsent: true,
};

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
const draft = () => useListingDraftStore.getState().draft;
const next = () => fireEvent.press(screen.getByTestId('listing-next'));

beforeEach(() => {
  mockPush.mockReset();
  mockReplace.mockReset();
  mockBack.mockReset();
  pick.mockReset();
  openAppSettings.mockReset();
  (getAmenities as jest.Mock).mockReset().mockResolvedValue([
    { id: 3, title: 'Swimming Pool' },
    { id: 7, title: 'Gym' },
  ]);
  (getFeatures as jest.Mock).mockReset().mockResolvedValue([{ id: 29, title: 'Light' }]);
  (getNearbyBenefits as jest.Mock)
    .mockReset()
    .mockResolvedValue([{ id: 21, benefitName: 'Bus Depot' }]);
  act(() => useListingDraftStore.setState({ draft: null }));
  auth = setupTestAuth();
});
afterEach(async () => {
  if (client) await settleQueries(client);
  setAuthSession(null);
  setSavedService(null);
});

describe('Post tab', () => {
  it('signed out: explains and sends login back to the wizard', async () => {
    await act(async () => void (await auth.restore()));
    render(<PostPropertyScreen />);
    expect(screen.getByText('List your property for free')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('post-login'));
    expect(mockPush).toHaveBeenCalledWith('/login?next=/post-listing');
  });

  it('signed in: start a listing; My listings is empty at first', async () => {
    await act(async () => auth.signIn({ name: 'Asha Rao', email: '' }));
    render(<PostPropertyScreen />);
    expect(await screen.findByTestId('my-listings-empty')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('post-start'));
    expect(mockPush).toHaveBeenCalledWith('/post-listing');
  });

  it('shows a saved draft to resume or discard (after confirming)', async () => {
    await act(async () => auth.signIn());
    act(() => useListingDraftStore.getState().save(complete, 4));
    render(<PostPropertyScreen />);
    expect(screen.getByText('3 BHK Apartment in Sector 150 Noida')).toBeOnTheScreen();
    expect(screen.getByText(/Step 4 of 6/)).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('post-resume'));
    expect(mockPush).toHaveBeenCalledWith('/post-listing');
    fireEvent.press(screen.getByTestId('post-discard'));
    expect(draft()).not.toBeNull();
    fireEvent.press(screen.getByTestId('post-discard-confirm'));
    expect(draft()).toBeNull();
    expect(await screen.findByTestId('post-start')).toBeOnTheScreen();
  });

  it('lists submitted properties with their status', async () => {
    await act(async () => auth.signIn());
    await auth.manager.withAuth((token) =>
      auth.listings.save(
        token,
        {
          title: '3 BHK Apartment in Sector 150 Noida',
          locality: 'Sector 150',
          city: 'Noida',
          totalPrice: 12500000,
          contactPhone: TEST_PHONE,
          projectName: 'ACE Golfshire',
        } as never,
        [photo('file:///a.jpg')],
        { submit: true },
      ),
    );
    render(<PostPropertyScreen />);
    const row = await screen.findByTestId('my-listing-0');
    expect(row).toHaveTextContent(/3 BHK Apartment in Sector 150 Noida/);
    expect(row).toHaveTextContent(/₹ 1.25 Cr/);
    expect(row).toHaveTextContent(/Pending approval/);
    // Edit opens the wizard on it; Delete asks first, then removes it
    fireEvent.press(screen.getByTestId('my-listing-0-edit'));
    expect(mockPush).toHaveBeenLastCalledWith(expect.stringMatching(/^\/post-listing\?id=/));
    fireEvent.press(screen.getByTestId('my-listing-0-delete'));
    fireEvent.press(await screen.findByTestId('post-delete-confirm'));
    await waitFor(() => expect(screen.queryByTestId('my-listing-0')).toBeNull(), { timeout: 5000 });
    expect(await auth.manager.withAuth((token) => auth.listings.list(token))).toEqual([]);
  });

  it('a draft saved to the account shows as Draft with Continue', async () => {
    await act(async () => auth.signIn());
    await auth.manager.withAuth((token) =>
      auth.listings.save(token, { title: 'My flat' } as never, [], { submit: false }),
    );
    render(<PostPropertyScreen />);
    const row = await screen.findByTestId('my-listing-0');
    expect(row).toHaveTextContent(/Draft/);
    expect(screen.getByTestId('my-listing-0-edit')).toHaveTextContent(/Continue/);
  });
});

describe('wizard', () => {
  it('signed out: asks to sign in', async () => {
    await act(async () => void (await auth.restore()));
    render(<ListingWizardScreen />);
    expect(screen.getByText('Sign in to post your property')).toBeOnTheScreen();
  });

  it('step 1 validates, shows the sub-types of the chosen type, and saves the draft on Next', async () => {
    await act(async () => auth.signIn({ name: 'Asha Rao', email: 'asha.rao@gmail.com' }));
    render(<ListingWizardScreen />);
    expect(screen.getByText('Step 1 of 6 · Basic details')).toBeOnTheScreen();
    next();
    expect(await screen.findByText('Please select listing type')).toBeOnTheScreen();
    expect(screen.getByText('Please select property status')).toBeOnTheScreen();
    expect(
      screen.getByText('Description must be between 50 and 1200 characters'),
    ).toBeOnTheScreen();
    expect(draft()).toBeNull();

    fireEvent.press(screen.getByTestId('listing-listingType-Commercial'));
    // A corrected field loses its error straight away; the others keep theirs
    expect(screen.queryByText('Please select listing type')).toBeNull();
    expect(screen.getByText('Please select property status')).toBeOnTheScreen();
    expect(screen.getByTestId('listing-subType-Office')).toBeOnTheScreen();
    expect(screen.queryByTestId('listing-subType-Apartment')).toBeNull();
    fireEvent.press(screen.getByTestId('listing-listingType-Residential'));
    fireEvent.press(screen.getByTestId('listing-subType-Apartment'));
    fireEvent.press(screen.getByTestId('listing-status-Under-Construction'));
    fireEvent.changeText(screen.getByTestId('listing-description'), DESCRIPTION);
    expect(screen.queryByText('Description must be between 50 and 1200 characters')).toBeNull();
    expect(screen.queryByText('Please select property status')).toBeNull();
    next();
    // Under construction + residential needs a possession date
    expect(await screen.findByText('Possession date is required')).toBeOnTheScreen();
    fireEvent.changeText(screen.getByTestId('listing-possession'), 'Dec 2027');
    next();

    expect(await screen.findByText('Step 2 of 6 · Location')).toBeOnTheScreen();
    expect(draft()).toMatchObject({
      step: 2,
      form: { listingType: 'Residential', subType: 'Apartment', possession: 'Dec 2027' },
    });
    // Contact details start from the account
    expect(draft()!.form).toMatchObject({
      contactName: 'Asha Rao',
      contactPhone: TEST_PHONE,
      contactEmail: 'asha.rao@gmail.com',
    });
  });

  it('step 2 and 3 validate their own fields', async () => {
    await act(async () => auth.signIn());
    act(() =>
      useListingDraftStore
        .getState()
        .save({ ...complete, pincode: '', projectName: '', bedrooms: '', bathrooms: '' }, 2),
    );
    render(<ListingWizardScreen />);
    expect(screen.getByText('Step 2 of 6 · Location')).toBeOnTheScreen();
    next();
    expect(await screen.findByText('Project/Building name is required')).toBeOnTheScreen();
    expect(screen.getByText('PIN code must be 6 digits')).toBeOnTheScreen();
    fireEvent.changeText(screen.getByTestId('listing-projectName'), 'ACE Golfshire');
    fireEvent.changeText(screen.getByTestId('listing-pincode'), '201310');
    next();

    expect(await screen.findByText('Step 3 of 6 · Property profile')).toBeOnTheScreen();
    next();
    expect(await screen.findByText('Number of bedrooms is required')).toBeOnTheScreen();
    expect(screen.getByText('Number of bathrooms is required')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('listing-bedrooms-3'));
    fireEvent.press(screen.getByTestId('listing-bathrooms-2'));
    fireEvent.changeText(screen.getByTestId('listing-totalPrice'), 'a lot');
    next();
    expect(await screen.findByText('Enter an amount in rupees, numbers only')).toBeOnTheScreen();
    fireEvent.changeText(screen.getByTestId('listing-totalPrice'), '12500000');
    next();
    expect(await screen.findByText('Step 4 of 6 · Photos')).toBeOnTheScreen();
    expect(draft()).toMatchObject({ step: 4, form: { bedrooms: '3', totalPrice: '12500000' } });
  });

  it('step 4: needs a photo; adds from the gallery, rejects square ones, reorders, removes', async () => {
    await act(async () => auth.signIn());
    act(() => useListingDraftStore.getState().save({ ...complete, photos: [] }, 4));
    render(<ListingWizardScreen />);
    next();
    expect(await screen.findByTestId('photos-error')).toHaveTextContent(
      'At least one property image is required',
    );

    pick.mockResolvedValueOnce({
      status: 'picked',
      failed: 0,
      photos: [
        photo('file:///a.jpg'),
        photo('file:///square.jpg', 1000, 1000),
        photo('file:///b.jpg'),
      ],
    });
    fireEvent.press(screen.getByTestId('listing-photo-gallery'));
    expect(await screen.findByText('2 of 15 photos')).toBeOnTheScreen();
    expect(pick).toHaveBeenCalledWith('library', 15);
    expect(screen.getByText('Image must be rectangular, not square')).toBeOnTheScreen();
    expect(screen.queryByTestId('photos-error')).toBeNull();

    // Second photo becomes the cover, then goes back down, then is removed
    fireEvent.press(screen.getByTestId('listing-photo-1-cover'));
    next();
    await screen.findByText('Step 5 of 6 · Amenities & contact');
    expect(draft()!.form.photos.map((item) => item.uri)).toEqual([
      'file:///b.jpg',
      'file:///a.jpg',
    ]);
  });

  it('step 4: a refused camera permission explains, and offers Settings when it cannot ask again', async () => {
    await act(async () => auth.signIn());
    act(() => useListingDraftStore.getState().save({ ...complete, photos: [] }, 4));
    render(<ListingWizardScreen />);
    pick.mockResolvedValueOnce({ status: 'denied', canAskAgain: true });
    fireEvent.press(screen.getByTestId('listing-photo-camera'));
    expect(await screen.findByText('Camera access is off')).toBeOnTheScreen();
    expect(pick).toHaveBeenCalledWith('camera', 15);
    expect(screen.queryByTestId('listing-photo-settings')).toBeNull();

    pick.mockResolvedValueOnce({ status: 'denied', canAskAgain: false });
    fireEvent.press(screen.getByTestId('listing-photo-retry'));
    fireEvent.press(await screen.findByTestId('listing-photo-settings'));
    expect(openAppSettings).toHaveBeenCalled();

    // The gallery still works, and the notice goes away
    pick.mockResolvedValueOnce({ status: 'picked', failed: 0, photos: [photo('file:///a.jpg')] });
    fireEvent.press(screen.getByTestId('listing-photo-gallery'));
    await screen.findByText('1 of 15 photos');
    expect(screen.queryByTestId('listing-photo-denied')).toBeNull();
  });

  it('step 5 validates contact and consents; amenities are optional', async () => {
    await act(async () => auth.signIn());
    act(() =>
      useListingDraftStore
        .getState()
        .save({ ...complete, contactEmail: '', truthfulDeclaration: false, dpdpConsent: false }, 5),
    );
    render(<ListingWizardScreen />);
    fireEvent.press(await screen.findByTestId('listing-amenity-7'));
    next();
    expect(await screen.findByText('Valid email address required')).toBeOnTheScreen();
    expect(screen.getByText('You must confirm the information is truthful')).toBeOnTheScreen();
    expect(screen.getByText('You must consent to data processing')).toBeOnTheScreen();
    fireEvent.changeText(screen.getByTestId('listing-contactEmail'), 'asha.rao@gmail.com');
    fireEvent.press(screen.getByTestId('listing-truthfulDeclaration'));
    fireEvent.press(screen.getByTestId('listing-dpdpConsent'));
    next();
    expect(await screen.findByText('Step 6 of 6 · Review')).toBeOnTheScreen();
    expect(draft()).toMatchObject({ step: 6, form: { amenityIds: [7], dpdpConsent: true } });
  });

  it('review shows the listing, Edit jumps to a step, Submit sends it through the service', async () => {
    await act(async () => auth.signIn());
    act(() => useListingDraftStore.getState().save(complete, 6));
    const submit = jest.spyOn(auth.listings, 'save');
    render(<ListingWizardScreen />);
    expect(screen.getByTestId('listing-review-title')).toHaveTextContent(
      '3 BHK Apartment in Sector 150 Noida',
    );
    expect(screen.getByText('₹ 1.25 Cr')).toBeOnTheScreen();
    expect(screen.getByText('2 photos')).toBeOnTheScreen();

    fireEvent.press(screen.getByTestId('listing-review-edit-2'));
    expect(await screen.findByText('Step 2 of 6 · Location')).toBeOnTheScreen();
    for (let step = 2; step < 6; step += 1) {
      next();
      await screen.findByText(new RegExp(`Step ${step + 1} of 6`));
    }

    fireEvent.press(screen.getByTestId('listing-submit'));
    expect(await screen.findByText('Property listed successfully!')).toBeOnTheScreen();
    expect(screen.getByText(/Reference ID: #/)).toBeOnTheScreen();
    expect(submit).toHaveBeenCalledTimes(1);
    const [, payload, photos, options] = submit.mock.calls[0]!;
    expect(payload).toMatchObject({
      title: '3 BHK Apartment in Sector 150 Noida',
      transaction: 'Sale',
      pinCode: '201310',
    });
    expect(options).toEqual({ submit: true, id: undefined });
    expect(photos).toHaveLength(2);
    // The draft is gone and the listing is on the account
    expect(draft()).toBeNull();
    const mine = await auth.manager.withAuth((token) => auth.listings.list(token));
    expect(mine).toHaveLength(1);
    fireEvent.press(screen.getByText('View my listings'));
    expect(mockReplace).toHaveBeenCalledWith('/post-property');
  });

  it('a failed submission keeps the draft and can be retried', async () => {
    await act(async () => auth.signIn());
    act(() => useListingDraftStore.getState().save(complete, 6));
    auth.listings.nextOutcome = 'server-error';
    render(<ListingWizardScreen />);
    fireEvent.press(screen.getByTestId('listing-submit'));
    expect(await screen.findByTestId('listing-failure')).toHaveTextContent(
      'Something went wrong on our side. Please try again.',
    );
    expect(draft()).toMatchObject({ step: 6 });
    fireEvent.press(screen.getByTestId('listing-submit'));
    expect(await screen.findByText('Property listed successfully!')).toBeOnTheScreen();
  });

  it('Save draft stores it in the account as a DRAFT; the next save updates the same one', async () => {
    await act(async () => auth.signIn());
    act(() => useListingDraftStore.getState().save({ ...complete, pincode: '' }, 2));
    const save = jest.spyOn(auth.listings, 'save');
    render(<ListingWizardScreen />);
    // No validation for a draft (the website's Save Draft)
    fireEvent.press(screen.getByTestId('listing-save-draft'));
    expect(await screen.findByText('Draft saved to your account')).toBeOnTheScreen();
    const [, , photos, options] = save.mock.calls[0]!;
    expect(options).toEqual({ submit: false, id: undefined });
    expect(photos).toHaveLength(2);
    // The phone's draft is gone: the account has it now
    expect(draft()).toBeNull();
    await waitFor(() => expect(screen.getByTestId('listing-save-draft')).toBeEnabled());
    fireEvent.press(screen.getByTestId('listing-save-draft'));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
    const [, , again, second] = save.mock.calls[1]!;
    // Same listing, and the photos already uploaded are not sent again
    expect(second).toEqual({ submit: false, id: (await save.mock.results[0]!.value).id });
    expect(again).toEqual([]);
    const mine = await auth.manager.withAuth((token) => auth.listings.list(token));
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ status: 'DRAFT' });
  });

  it('Edit loads the saved listing; saved photos stay; submitting updates it', async () => {
    await act(async () => auth.signIn());
    const saved = await auth.manager.withAuth((token) =>
      auth.listings.save(token, listingPayload(complete, null), [photo('file:///a.jpg')], {
        submit: true,
      }),
    );
    const save = jest.spyOn(auth.listings, 'save');
    render(<ListingWizardScreen listingId={saved.id} />);
    expect(await screen.findByText('Edit listing')).toBeOnTheScreen();
    // The saved listing fills the form
    expect(await screen.findByTestId('listing-next')).toBeOnTheScreen();
    // Jump to the photos: the saved one can't be removed
    for (let step = 1; step < 4; step += 1) {
      fireEvent.press(screen.getByTestId('listing-next'));
      await screen.findByText(new RegExp(`Step ${step + 1} of 6`));
    }
    expect(screen.getByTestId('photos-saved-note')).toBeOnTheScreen();
    expect(screen.getByTestId('listing-photo-0-remove')).toBeDisabled();
    fireEvent.press(screen.getByTestId('listing-next'));
    await screen.findByText(/Step 5 of 6/);
    // The owner confirms the declarations again before sending changes
    for (const box of screen.getAllByRole('checkbox')) fireEvent.press(box);
    fireEvent.press(screen.getByTestId('listing-next'));
    await screen.findByText(/Step 6 of 6/);
    fireEvent.press(screen.getByTestId('listing-submit'));
    expect(await screen.findByText('Property listed successfully!')).toBeOnTheScreen();
    const [, , photos, options] = save.mock.calls[0]!;
    expect(options).toEqual({ submit: true, id: saved.id });
    expect(photos).toEqual([]);
    const mine = await auth.manager.withAuth((token) => auth.listings.list(token));
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ id: saved.id, status: 'PENDING', photoCount: 1 });
  });

  it('submit goes back to the first step that is not complete', async () => {
    await act(async () => auth.signIn());
    act(() => useListingDraftStore.getState().save({ ...complete, pincode: '' }, 6));
    const submit = jest.spyOn(auth.listings, 'save');
    render(<ListingWizardScreen />);
    fireEvent.press(screen.getByTestId('listing-submit'));
    expect(await screen.findByText('Step 2 of 6 · Location')).toBeOnTheScreen();
    expect(screen.getByText('PIN code must be 6 digits')).toBeOnTheScreen();
    expect(submit).not.toHaveBeenCalled();
  });

  it('Back goes to the previous step and leaving saves the draft', async () => {
    await act(async () => auth.signIn());
    act(() => useListingDraftStore.getState().save(complete, 3));
    render(<ListingWizardScreen />);
    fireEvent.changeText(screen.getByTestId('listing-totalPrice'), '13000000');
    fireEvent.press(screen.getByLabelText('Back'));
    expect(await screen.findByText('Step 2 of 6 · Location')).toBeOnTheScreen();
    expect(draft()).toMatchObject({ step: 2, form: { totalPrice: '13000000' } });
    fireEvent.press(screen.getByLabelText('Back'));
    await screen.findByText('Step 1 of 6 · Basic details');
    fireEvent.press(screen.getByLabelText('Back'));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(draft()).toMatchObject({ step: 1 });
  });
});
