/**
 * The website's canonical origin. https://www.mypropertyfact.in answers with a 301 to this host
 * (Cloudflare; checked 14 Oct 2026), so anything the app POSTs to or verifies uses WEB_ORIGIN.
 * Share links may still use EXPO_PUBLIC_WEB_URL (www): browsers follow the redirect.
 */
export const WEB_ORIGIN = 'https://mypropertyfact.in';

/** Hosts whose links open the app (App Links / Universal Links): the canonical host and www. */
export const WEB_HOSTS = ['mypropertyfact.in', 'www.mypropertyfact.in'] as const;
