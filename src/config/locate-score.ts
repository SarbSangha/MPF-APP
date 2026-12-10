/**
 * Locate Score (the website's /locate-score): a separate scoring service, not the MPF API. The
 * website's .env.local has a cut-off value ("https://location-"); this is the URL its live build
 * uses (read from mypropertyfact.in's own scripts on 3 Dec 2026). Use approved by the user on
 * 3 Dec 2026. It is a public URL (the website ships it to every browser).
 *
 * TODO(backend): serve it from the app config endpoint (backend #15), so a move of the service
 * doesn't need an app release; confirm with the client that the app may use it.
 */
export const LOCATE_SCORE = {
  baseUrl: 'https://location-intelligence1.onrender.com/',
  /** The website polls every 1.5 s, 60 times (about 90 s) */
  pollIntervalMs: 1500,
  maxPolls: 60,
  /** The service sleeps when idle (Render); waking it took ~30 s when measured */
  requestTimeoutMs: 60_000,
  /**
   * The cities the website offers (checked 3 Dec 2026: Faridabad, Ghaziabad, Greater Noida,
   * Gurugram, Noida). The website lists the cities that have localities in the CMS, which needs
   * city/all (1.4 MB, never called by the app), so the list is kept here.
   * TODO(backend #1): a light cities endpoint with a locality count would make this automatic.
   */
  cities: ['faridabad', 'ghaziabad', 'greater-noida', 'gurugram', 'noida'],
} as const;
