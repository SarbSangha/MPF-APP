import { useEnquiryStore } from './enquiry-store';
import { useLeadStore } from './lead-store';
import { useListingDraftStore } from './listing-draft-store';
import { usePushStore } from './push-sync';
import { useRecentSearchStore } from './recent-search-store';
import { useRecentViewedStore } from './recent-viewed-store';
import { useSavedStore } from './saved-store';
import { useVerifiedPhoneStore } from './verified-phone-store';

/**
 * Removes everything on the phone that belongs to the person who was using it: saved projects,
 * recently viewed, recent searches, the contact details that pre-fill lead forms, unsent
 * enquiries, the list of sent enquiries, the Post Property draft and the verified phone number. Runs on logout, when the session is rejected, and after account deletion (client
 * decision, 12 Oct 2026). Saved projects return from the account at the next login.
 *
 * Not user data, so kept: the chosen city, theme and the cached public catalogue.
 * Every store that holds user-specific data must be cleared here; a test lists them.
 */
export function clearUserData() {
  useSavedStore.getState().clear();
  useRecentViewedStore.getState().clear();
  useRecentSearchStore.getState().clear();
  useLeadStore.setState({ profile: null, pending: {} });
  useEnquiryStore.getState().clear();
  useListingDraftStore.getState().discard();
  usePushStore.getState().clearInbox();
  useVerifiedPhoneStore.getState().forget();
}
