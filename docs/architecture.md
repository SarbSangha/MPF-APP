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

## Environments

`APP_ENV` (development / staging / production) selects app name, app ID and URL scheme in
`app.config.ts`; EAS build profiles in `eas.json` set it plus the `EXPO_PUBLIC_*` URLs. All three can be
installed side by side (`in.mypropertyfact.app.dev`, `.staging`, and the production ID).
No staging API exists yet, so every environment reads production — **GET requests only**.

## Testing

- Jest (`jest-expo`) + React Native Testing Library. Tests sit in `__tests__/` next to the code.
- API schemas are tested against trimmed real responses in `src/api/__fixtures__/`.
- `react-native-mmkv` is replaced by its in-memory mock in `jest.setup.ts`.
- Maestro flows for end-to-end (from step 10).

## Decisions

See `docs/decisions/` for the reasoning behind the stack and the key trade-offs.
