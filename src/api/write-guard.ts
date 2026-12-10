import { AUTH, type AuthServiceKind } from '@/config/auth';
import { LEADS, type LeadOtpSource, type LeadServiceKind } from '@/config/leads';
import { env } from '@/lib/env';

/**
 * Sprint rule: the app never sends a write (POST/PUT/PATCH/DELETE) to the live API. It would
 * create real leads in the client's CRM, and enquiry/post accepts unverified leads (client
 * question 1). Two layers enforce it:
 *
 *  1. assertWriteAllowed(): the gate for code that means to write (ApiLeadService). A write is
 *     allowed only when the lead service is "api", its base URL is configured, the URL is under
 *     that base, and the build is not a development build.
 *     Two narrow exceptions: while LEADS.otp is "website" (or real leads are on), a POST to
 *     exactly one of the website's two lead OTP URLs passes; while LEADS.realEnquiries is on
 *     (off until the user approves real leads), a POST to exactly {apiUrl}enquiry/post passes.
 *     Nothing else on the website or the API does.
 *  2. installWriteGuard(): wraps global fetch at start-up (app and Jest), so ANY non-GET request
 *     to the API host or mypropertyfact.in is refused unless the same rule allows it, including
 *     requests from code that never asked.
 */

export class WriteBlockedError extends Error {
  constructor(method: string, url: string, reason: string) {
    super(`Blocked ${method} ${url}: ${reason}`);
    this.name = 'WriteBlockedError';
  }
}

export interface WriteContext {
  service: LeadServiceKind;
  apiBaseUrl: string;
  appEnv: 'development' | 'staging' | 'production';
  /** "website" allows POST to exactly the two website lead OTP URLs; off ("mock") by default */
  otp?: LeadOtpSource;
  websiteOtpBaseUrl?: string;
  /** Real leads: allows POST to exactly enquiryUrl. Off by default */
  realEnquiries?: boolean;
  enquiryUrl?: string;
  /**
   * Owner / broker accounts on the real backend ("api", user decision 4 Dec 2026): allows POST to
   * exactly the website's three /api/broker/* sign-in routes, and writes to exactly
   * {ownerApiUrl}user/property-listings (POST) and …/user/property-listings/{id} (PUT, PATCH,
   * DELETE); and the portal's own data: PUT {ownerApiUrl}users/me (profile) and
   * PUT {ownerApiUrl}enquiry/update-status/{id} (a lead's status). Never in development builds.
   * Off ("mock") by default.
   */
  ownerAccounts?: AuthServiceKind;
  ownerApiUrl?: string;
  ownerWebOrigin?: string;
}

/** The exact URLs of the website's owner / broker sign-in (app/api/broker/*). */
export function brokerAuthRouteUrls(webOrigin: string): string[] {
  const base = webOrigin.replace(/\/+$/, '');
  return ['send-otp', 'verify-otp', 'login-otp'].map((route) => `${base}/api/broker/${route}`);
}

/** Whether this is one of the owner writes the context allows (see WriteContext.ownerAccounts). */
function isAllowedOwnerWrite(verb: string, url: string, context: WriteContext): boolean {
  if (context.ownerAccounts !== 'api' || context.appEnv === 'development') return false;
  if (verb === 'POST' && context.ownerWebOrigin) {
    if (brokerAuthRouteUrls(context.ownerWebOrigin).includes(url)) return true;
  }
  if (!context.ownerApiUrl) return false;
  const api = context.ownerApiUrl.replace(/\/?$/, '/');
  // The portal's own data (user decision, 4 Dec 2026): profile edits and lead statuses
  if (verb === 'PUT' && url === `${api}users/me`) return true;
  if (verb === 'PUT' && url.startsWith(`${api}enquiry/update-status/`)) {
    return /^\d+$/.test(url.slice(`${api}enquiry/update-status/`.length));
  }
  const listings = `${api}user/property-listings`;
  if (verb === 'POST') return url === listings;
  if (verb === 'PUT' || verb === 'PATCH' || verb === 'DELETE') {
    return url.startsWith(`${listings}/`) && /^\d+$/.test(url.slice(listings.length + 1));
  }
  return false;
}

/** The one API URL real leads go to (the website's enquiry/post) */
export const enquiryPostUrl = (apiUrl: string) => `${apiUrl.replace(/\/?$/, '/')}enquiry/post`;

/** The exact URLs the OTP exception covers (the website's app/api/lead/*-otp routes). */
export function websiteOtpRouteUrls(baseUrl: string): string[] {
  const base = baseUrl.replace(/\/+$/, '');
  return [`${base}/api/lead/send-otp`, `${base}/api/lead/verify-otp`];
}

const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function defaultWriteContext(): WriteContext {
  return {
    service: LEADS.service,
    apiBaseUrl: LEADS.apiBaseUrl,
    appEnv: env.appEnv,
    otp: LEADS.otp,
    websiteOtpBaseUrl: LEADS.websiteOtpBaseUrl,
    realEnquiries: LEADS.realEnquiries,
    enquiryUrl: enquiryPostUrl(env.apiUrl),
    ownerAccounts: AUTH.service,
    ownerApiUrl: AUTH.apiBaseUrl,
    ownerWebOrigin: AUTH.webOrigin,
  };
}

/** Throws WriteBlockedError unless this request may be sent. Reads always pass. */
export function assertWriteAllowed(
  method: string,
  url: string,
  context: WriteContext = defaultWriteContext(),
): void {
  const verb = method.toUpperCase();
  if (READ_METHODS.has(verb)) return;
  if (isAllowedOwnerWrite(verb, url, context)) return;
  if (
    verb === 'POST' &&
    (context.otp === 'website' || context.realEnquiries) &&
    context.websiteOtpBaseUrl &&
    websiteOtpRouteUrls(context.websiteOtpBaseUrl).includes(url)
  ) {
    return;
  }
  if (
    verb === 'POST' &&
    context.realEnquiries &&
    context.enquiryUrl &&
    url === context.enquiryUrl
  ) {
    return;
  }
  if (context.service !== 'api') {
    throw new WriteBlockedError(verb, url, 'lead service is the mock (src/config/leads.ts)');
  }
  if (!context.apiBaseUrl) {
    throw new WriteBlockedError(verb, url, 'no backend lead endpoint is configured');
  }
  if (context.appEnv === 'development') {
    throw new WriteBlockedError(verb, url, 'development builds never write to the API');
  }
  if (!url.startsWith(context.apiBaseUrl)) {
    throw new WriteBlockedError(verb, url, 'only the configured lead endpoints may be written to');
  }
}

const hostOf = (url: string) => /^[a-z]+:\/\/([^/?#:]+)/i.exec(url)?.[1]?.toLowerCase() ?? '';

/** Hosts the guard protects: the API host and anything under mypropertyfact.in. */
export function isProtectedUrl(url: string, apiUrl: string = env.apiUrl): boolean {
  const host = hostOf(url);
  if (!host) return false;
  return (
    host === hostOf(apiUrl) || host === 'mypropertyfact.in' || host.endsWith('.mypropertyfact.in')
  );
}

type Fetch = typeof fetch;
let installedGlobally = false;

function requestUrl(input: Parameters<Fetch>[0]): string {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

/** Wraps `target.fetch` (global fetch by default) so protected writes must pass the rule. */
export function installWriteGuard(target?: { fetch: Fetch }) {
  const isGlobal = !target;
  const host = target ?? (globalThis as unknown as { fetch: Fetch });
  if (isGlobal && installedGlobally) return;
  if (typeof host.fetch !== 'function') return;
  // Bound: some fetch implementations (Expo's) fail when called without their receiver
  const original = host.fetch.bind(host);
  host.fetch = (input, init) => {
    const url = requestUrl(input);
    const method =
      init?.method ?? (typeof input === 'object' && 'method' in input ? input.method : 'GET');
    if (isProtectedUrl(url)) {
      try {
        assertWriteAllowed(method, url);
      } catch (error) {
        return Promise.reject(error);
      }
    }
    return original(input, init);
  };
  if (isGlobal) installedGlobally = true;
}
