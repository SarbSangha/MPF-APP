/**
 * Links that depend on things outside the app. Empty or false = the entry is hidden, so nothing
 * unfinished is ever shown (stores reject placeholder features).
 */
export const APP_LINKS = {
  /**
   * Store pages for "Rate the app".
   * TODO(release): fill in once the app is published (Play: market://details?id=…, App Store:
   * itms-apps://apps.apple.com/app/id…?action=write-review).
   */
  storeUrl: { android: '', ios: '' },
  /**
   * The website has no Terms page (client question 23). The /terms route exists but shows
   * "not available" and no link points to it until this is true. Launch blocker.
   */
  termsEnabled: false,
} as const;
