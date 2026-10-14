# Architecture

Native Android/iOS client for mypropertyfact.in. One Expo (React Native) codebase, reading the
website's existing REST API. No WebViews.

```
┌──────────────────────── src/app (Expo Router) ────────────────────────┐
│ Routes only. Thin screens that compose feature components.             │
└───────────────┬────────────────────────────────────────────────────────┘
                │ imports
┌───────────────▼──────────────┐   ┌──────────────────────────────────┐
│ src/features/<feature>/       │──▶│ src/components/ui (design system) │
│ screens' building blocks,     │   │ src/theme (tokens)                │
│ hooks using api/queries       │   └──────────────────────────────────┘
└───────────────┬──────────────┘
                │ useQuery(projectQueries.detail(slug)) …
┌───────────────▼──────────────────────────────────────────────────────┐
│ src/api                                                               │
│  queries.ts      queryOptions per resource (keys + freshness)         │
│  endpoints/      typed functions: fetch → Zod validate → domain rules │
│  domain/         website-only business rules (hidden, aliases, price) │
│  schemas/        Zod schemas = the app's view of the API              │
│  http.ts         timeouts, retries, error normalisation, auth header  │
│  images.ts       image URLs + cache policy                            │
└───────────────┬──────────────────────────────────────────────────────┘
                │ fetch (GET only during development)
        https://apis.mypropertyfact.in/api/v1/
```

## Folders

| Folder                                   | Contains                                                                       | Rules                                                                                                                                             |
| ---------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/`                               | Expo Router routes and layouts                                                 | No business logic, no fetching. A route file renders a feature screen.                                                                            |
| `src/features/<name>/`                   | Feature screens, components, hooks                                             | May import `api`, `components/ui`, `stores`, `theme`, `lib`. Features don't import each other — shared pieces move to `components/ui` or `hooks`. |
| `src/components/ui/`                     | Design-system components                                                       | No API calls. Tokens only (no inline colours or magic numbers).                                                                                   |
| `src/api/`                               | Everything that talks to the backend                                           | The only place that knows URLs, response shapes and website-only rules.                                                                           |
| `src/stores/`                            | Zustand stores (selected city, filters, auth session)                          | Client state only. Server data lives in TanStack Query, never in a store.                                                                         |
| `src/theme/`                             | Design tokens, light + dark                                                    | Single source of visual truth.                                                                                                                    |
| `src/lib/`                               | env, storage, logger, auth token, analytics, crash reporting, i18n, deep links | Thin wrappers around platform/SDKs so features never import SDKs directly.                                                                        |
| `src/hooks/`, `src/utils/`, `src/types/` | Cross-feature helpers                                                          | Pure, tested.                                                                                                                                     |
| `docs/`                                  | API inventory, design, decisions (ADRs), deep links                            | Keep in sync with code.                                                                                                                           |

Features: `home`, `search`, `projects`, `project-detail`, `builders`, `cities`, `blog`, `leads`,
`post-property`, `auth`, `profile`, `content` (about / careers / contact / legal).

## Data flow

1. A feature calls `useQuery(projectQueries.detail(slug))` (or `useInfiniteQuery` for lists).
2. The query function calls an endpoint in `src/api/endpoints/`, which calls `api.get(path, { schema })`.
3. `http.ts` adds the bearer token (if any), applies a 15 s timeout, retries network/5xx/429 errors
   twice with exponential backoff, and validates the JSON with Zod.
4. The endpoint applies domain rules (hide Ashiana, resolve city aliases, map 400 → not-found).
5. Every failure is an `ApiError` with a `kind` (`network`, `timeout`, `http`, `parse`, `validation`,
   `not-found`, `aborted`), so screens show the right empty/error state.

### Caching and offline

- TanStack Query holds server data. Freshness per kind (`STALE` in `queries.ts`): listings 5 min,
  details 15 min, content 30 min, reference data 24 h.
- The query cache is persisted to MMKV (`mpf.query-cache`) for 24 h, so recently viewed projects and
  lists open offline. City detail (~200 KB of HTML) is not persisted. Three guards keep saved data
  from breaking a screen (`src/api/persisted-cache.ts`): the cache is discarded when the app version
  or `CACHE_SCHEMA_VERSION` changes (a test fails if `src/api/schemas` changes without a bump);
  everything restored is re-validated against the Zod schemas and mismatches are dropped; and the
  root error screen's "Try again" clears the saved cache first.
- Queries refetch when the app returns to the foreground.
- Images: expo-image `memory-disk` cache (works despite the API's `no-store` headers — see
  docs/api-inventory.md → Images).

### Storage

| What                                | Where                                                               |
| ----------------------------------- | ------------------------------------------------------------------- |
| Access/refresh tokens               | `expo-secure-store` (Keychain / Keystore) — `src/lib/auth-token.ts` |
| Preferences (city, recent searches) | MMKV `mpf.app`                                                      |
| Query cache                         | MMKV `mpf.query-cache`                                              |

## App shell

`src/app/_layout.tsx` starts crash reporting and i18n before the first render, keeps the splash
screen up until Inter is loaded, and wraps everything in `AppProviders`
(`src/features/shell/AppProviders.tsx`), in this order:

gesture handler → safe areas → i18n → theme (follows the system, user can override; persisted in
MMKV) → React Navigation theme (from tokens) → TanStack Query (persisted) → bottom-sheet modals →
toasts.

- **Navigation**: a root Stack with the `(tabs)` group as anchor — Home, Search, Saved, Post,
  Profile — and stack screens on top (project, builder, city, listing, projects, blog, enquiry and
  login as modals, content pages, settings). Deep links open on top of the tabs, so Back always
  works.
- **Errors**: `RootErrorBoundary` (Expo Router `ErrorBoundary` export) catches render errors,
  reports them to Sentry and offers Try again. Screen-level API errors use `ErrorState`.
- **Deep links**: `src/app/+native-intent.tsx` rewrites incoming website URLs with
  `mapIncomingLink()`; see `docs/deep-links.md`.
- **Client state**: Zustand stores in `src/stores/` (e.g. `useCityStore`), persisted to MMKV.

## Website ↔ app configuration

The app reads **the same live data source as the website** (verified 12 Oct 2026 against the
website's code and the pages it serves):

- API: `https://apis.mypropertyfact.in/api/v1/` in every EAS profile, `.env.example` and tests.
- Images: `https://apis.mypropertyfact.in/api/v1/get/images/` — one base for every image type
  (`properties/`, `builders/`, `blog/`, `amenity/`, `nearby-benefit/`, `cities/`,
  `property-listings/`), exactly the folders the live website serves. Built only by
  `src/api/images.ts`.
- `src/lib/__tests__/environments.test.ts` fails if any build profile drifts from these, or if the
  image base stops being `{API}get/images/`.

How each website variable maps to the app (names from the website's code and `.env`; values
were not copied):

| Website variable                                                     | Website use                                               | In the app                                                                                                             | When                                     |
| -------------------------------------------------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `NEXT_PUBLIC_API_URL`                                                | Backend base URL                                          | `EXPO_PUBLIC_API_URL`                                                                                                  | Done                                     |
| `NEXT_PUBLIC_IMAGE_URL`                                              | Image base URL                                            | `EXPO_PUBLIC_IMAGE_URL`                                                                                                | Done                                     |
| `NEXT_PUBLIC_ROOT_URL`, `NEXT_PUBLIC_UI_URL`                         | Website origin (sitemap, links)                           | `EXPO_PUBLIC_WEB_URL` (share links, deep links, website-relative images)                                               | Done                                     |
| GA4 `G-QCFJENDW3M`, GTM `GTM-WL4BBZM8` (hard-coded in the website)   | Web analytics                                             | Firebase Analytics with the same event names (`src/lib/analytics.ts` provider)                                         | Sprint 5                                 |
| Facebook Pixel                                                       | Ads attribution                                           | Meta App ID + Meta SDK, behind consent / App Tracking Transparency                                                     | Sprint 5                                 |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID`                                       | Google sign-in (web)                                      | **Not reused.** Native Google sign-in needs separate Android and iOS OAuth client IDs in the same Google Cloud project | Sprint 4, only if Google login is wanted |
| `NEXT_PUBLIC_LOCATE_SCORE_API_URL`                                   | Locate-score tool                                         | Not needed (no app screen)                                                                                             | —                                        |
| `NEXT_PUBLIC_ELDECO_API_KEY`                                         | Eldeco landing pages                                      | Not needed. Note: `NEXT_PUBLIC_` means the website already ships it to every browser — client question                 | —                                        |
| `BROKER_AUTH_INTERNAL_SECRET`                                        | Website server → backend login calls                      | **Never in the app.** Replaced by backend mobile-OTP endpoints (api-inventory Missing #2)                              | Sprint 4 (backend)                       |
| `SMS_API_URL`, `SMS_API_KEY`, `SMS_SENDER_ID`                        | Website server sends lead OTPs                            | **Never in the app.** Backend sends OTPs (Missing #2, #3)                                                              | Sprint 3–4 (backend)                     |
| `NEXTAUTH_SECRET`, `LOGIN_PROXY_URL`, `GOOGLE_CLIENT_SECRET`         | Server-side auth (not referenced in current website code) | **Never in the app**; covered by the backend mobile-OTP item                                                           | —                                        |
| `GOOGLE_MAPS_API_KEY`, `GOOGLE_MAPS_GEOCODING_API_KEY`               | Website server (geocoding)                                | **Never in the app.** If the app needs maps, it gets its own key restricted to the app's package/bundle ID             | Sprint 3 (if native map)                 |
| `MPF_CRM_WEBHOOK_KEY`, `CRM_RITZ_UID`, `CRM_RITZ_PWD`, `MPF_API_URL` | Website server → CRM                                      | **Never in the app.** App leads go to the backend, which forwards to the CRM                                           | —                                        |
| `ONYX_GTAG_KEY`                                                      | Unknown (not referenced in website code)                  | **Question for the client**: what is it, and does the app need it?                                                     | —                                        |

**Enforcement**: `npm run check:secrets` (`scripts/check-secrets.mjs`) runs in CI, in the pre-commit
hook, and fails if any server-only variable name or a credential-shaped string (Google OAuth secret,
Google API key, private key, JWT, AWS/GitHub/Slack tokens) appears in `src/`, `app.config.ts`,
`eas.json`, `.env.example`, `package.json` or `jest.env.ts`. To also check the actual secret
**values** locally (they can't be stored in the repo for CI):

```bash
node scripts/check-secrets.mjs --env-file ../my-property-fact/my-property-fact/.env.local
```

It prints variable names only, never values.

The **built bundle** is checked too: `npm run check:bundle` exports the Android bundle to `dist/`
and `scripts/check-bundle-secrets.mjs` fails if any of the same names (`scripts/secret-names.mjs`)
is in it, whatever code or dependency put it there. It runs in CI after the tests.

### Running against a local backend (port 8005)

The Android emulator can't reach your PC as `localhost` — inside the emulator, `localhost` is the
emulator itself. Use `10.0.2.2`, the emulator's alias for the host machine. Put the override in
**`.env.local`** (git-ignored by `.env*.local`; never commit it), then restart Metro:

```bash
# .env.local — local backend (never committed)
EXPO_PUBLIC_API_URL=http://10.0.2.2:8005/api/v1/
EXPO_PUBLIC_IMAGE_URL=http://10.0.2.2:8005/api/v1/get/images/
```

- Check the path with the backend team: the website's `.env.example` uses `http://localhost:8005/`
  (no `/api/v1/`), so a local backend may serve from the root. Keep the image base as
  `{API}get/images/`.
- Alternative: `adb reverse tcp:8005 tcp:8005` and use `http://localhost:8005/…`.
- A real phone on Wi-Fi needs the PC's LAN IP (e.g. `http://192.168.1.20:8005/api/v1/`) and the
  backend listening on `0.0.0.0`.
- Plain `http://` works only in **development** builds (debug builds allow cleartext traffic);
  staging and production builds require HTTPS.
- A local backend is the place to try POST endpoints (enquiries, login) — never production.

## Environments

`APP_ENV` (development / staging / production) selects app name, app ID and URL scheme in
`app.config.ts`; EAS build profiles in `eas.json` set it plus the `EXPO_PUBLIC_*` URLs. All three can be
installed side by side (`in.mypropertyfact.app.dev`, `.staging`, and the production ID).
No staging API exists yet, so every environment reads production — **GET requests only**.

## Testing

- Jest (`jest-expo`) + React Native Testing Library. Tests sit in `__tests__/` next to the code.
- API schemas are tested against trimmed real responses in `src/api/__fixtures__/`.
- Components render through `renderWithProviders` (`src/test-utils/render.tsx`): theme + i18n,
  light or dark.
- `jest.setup.ts` swaps in official mocks for native pieces: MMKV (in-memory), Reanimated +
  Worklets, safe-area insets.
- Design tokens are tested for WCAG AA contrast and the 4 pt grid.
- Maestro flows in `.maestro/` (launch → all tabs; website link → project screen).
- CI (`.github/workflows/ci.yml`): lint, format check, typecheck, tests on every push and PR.

## Decisions

See `docs/decisions/` for the reasoning behind the stack and the key trade-offs.
