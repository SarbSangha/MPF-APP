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
  lists open offline. City detail (~200 KB of HTML) is not persisted. The cache is dropped when the app
  version changes.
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
