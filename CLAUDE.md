@AGENTS.md

# My Property Fact — mobile app

Native Android/iOS app for mypropertyfact.in (real-estate listings and lead generation, India).
Every website feature is rebuilt as a native screen — never wrap website pages in a WebView
(Apple guideline 4.2).

> Interim version (Sprint 0, steps 1–4). The full version — delivery plan, design rules, CI — is
> written in Sprint 0 step 10.

## Read first

- `docs/api-inventory.md` — every endpoint, parameter and response shape, backend gaps, client questions
- `docs/architecture.md` — folders, data flow, caching, environments
- `docs/decisions/` — why the stack and key trade-offs are what they are
- `src/api/domain/README.md` — website-only business rules and when each can be deleted

## Hard rules

- **Production API: GET requests only.** Never call POST/PUT/DELETE or submit a form against
  `apis.mypropertyfact.in` — it creates real leads. Writes go through mock services until the backend
  provides app endpoints (see api-inventory → Fallbacks).
- **Never call `city/all` or `projects`** (1.4 MB / 1.16 MB). Use `getProjectListing` and the static
  city list.
- **Website source `../my-property-fact/my-property-fact` is read-only.** Trace API calls there; never
  modify, move, or run install/build commands in that folder.
- No secrets in the app. `EXPO_PUBLIC_*` values ship in the bundle.
- Display API data exactly as given; report suspicious data to the client instead of "fixing" it.
- Ask before adding a library that isn't already in `package.json`. Use `npx expo install`.

## Code rules

- TypeScript strict, no `any`.
- `src/app/` holds routes only. Features never `fetch`: they use `src/api/queries.ts` with TanStack Query.
- Website-only business rules go in `src/api/domain/` only, with tests.
- Every new endpoint: Zod schema + fixture test.
- Tokens in `expo-secure-store` only; preferences and query cache in MMKV (`src/lib/storage.ts`).
- Every screen handles loading, empty and error states. Every feature ships with tests.

## Commands

```bash
npm start               # dev server (development build needed: MMKV is native)
npm test                # Jest
npm run lint            # ESLint (expo lint)
npm run typecheck       # tsc --noEmit
npm run format          # Prettier
npx expo-doctor         # dependency/config health
```

Run `npm run lint`, `npm run typecheck` and `npm test` before calling a task done.
The pre-commit hook runs lint-staged and the typecheck.
