@AGENTS.md

# My Property Fact — mobile app

Native Android/iOS app (phones and tablets) for mypropertyfact.in: real-estate listings and lead
generation for new projects across India, strongest in Delhi NCR. Every website feature is rebuilt
as a native screen — **never wrap website pages in a WebView** (Apple guideline 4.2).

## Delivery plan

| Sprint | Scope                                                                                                                                                                                          | Status      |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| 0      | Foundation, API inventory, design direction, design system, navigation shell, deep links, CI                                                                                                   | Done        |
| 1      | Home, global search, projects listing with all filters and sort                                                                                                                                | Done        |
| 2      | Category listings, city pages, city × type SEO pages, project detail (part 1)                                                                                                                  | Done        |
| 3      | Project detail (complete), lead forms, brochure (lead-gated), builder pages and directory                                                                                                      | Done        |
| 4      | OTP login, saved projects, blog list + reader, Post Property (multi-step, photo upload)                                                                                                        | Done        |
| 5      | About, careers, contact, privacy, settings, notifications, push (mock registration), analytics events (debug sink), EMI and loan-eligibility calculators. Compare dropped (client question 31) | Done        |
| —      | v1.0 release ("browse + enquire", `docs/release.md`): QA hardening, performance pass, store assets, store submission                                                                           | In progress |

Backend dependencies per sprint: `docs/api-inventory.md` → "Missing for the app" and "Fallbacks".

## Read first

- `docs/api-inventory.md` — endpoints, params, response shapes, backend gaps, client questions
- `docs/architecture.md` — folders, data flow, caching, environments
- `docs/design/principles.md` and `docs/design/system.md` — UX rules, tokens, components
- `docs/deep-links.md` — website URL → app route map
- `docs/decisions/` — ADRs for the stack and key trade-offs
- `src/api/domain/README.md` — website-only business rules and when each can be deleted

## Stack (locked — ask before substituting or adding a library)

TypeScript strict · React Native 0.86 / Expo SDK 57 · Expo Router (typed routes) · TanStack Query
(server data, persisted to MMKV) · Zustand (client state) · React Hook Form + Zod (forms) · Zod
(API validation) · FlashList · expo-image · expo-video (ADR 0006) · Reanimated 4 ·
@gorhom/bottom-sheet · react-native-mmkv · expo-secure-store · i18next · Sentry · Firebase (Sprint 5; no-op wrappers now) · Jest + React
Native Testing Library 13 · Maestro · ESLint + Prettier · EAS Build/Submit/Update · GitHub Actions.

Install with `npx expo install <pkg>` (SDK-compatible versions). Version pins that differ from latest
are explained in `docs/decisions/0004-dependency-version-pins.md`.

## Hard rules

- **Production API: GET only.** Never call POST/PUT/DELETE or submit a form against
  `apis.mypropertyfact.in` — it creates real leads. `src/api/write-guard.ts` refuses every non-GET
  request to the API in the app and in Jest; leads go through `LeadService` (`src/api/leads`), the
  mock until `src/config/leads.ts` is switched to the backend's app endpoints (backend #3).
  The only write exceptions are the real lead flow, approved by the user on 1 Dec 2026 (the
  sales team expects app leads) and ON in staging and production, OFF in development
  (`LEADS.otpByEnv`, `LEADS.realEnquiriesByEnv` in `src/config/leads.ts`): POST to exactly
  `https://mypropertyfact.in/api/lead/send-otp` and `/verify-otp` (real SMS) and to exactly
  `{apiUrl}enquiry/post` (`src/api/leads/enquiry-post.ts`: a real lead in the CRM). Staging texts
  only the numbers in the EAS variable `OTP_TEST_NUMBERS`. Phone-only verification (welcome screen
  "Login to get started" / "Do it later", and before Call / WhatsApp) uses the same send-otp /
  verify-otp; a Call or WhatsApp tap by a verified number also sends one CRM lead per project and
  channel a day through the same `enquiry/post` (user decision, 3 Dec 2026; `src/hooks/useVerifiedContact.ts`).
  Owner / broker posting is the third exception (user decision, 4 Dec 2026; ON in staging and
  production, OFF in development, `OWNER_ACCOUNTS_BY_ENV` in `src/config/auth.ts`): POST to
  exactly `https://mypropertyfact.in/api/broker/send-otp`, `/verify-otp`, `/login-otp` (real SMS,
  real accounts), POST `{apiUrl}user/property-listings` and PUT/PATCH/DELETE
  `{apiUrl}user/property-listings/{id}` (real listings the admin team reviews), and the portal's
  own data (same decision): PUT exactly `{apiUrl}users/me` (profile) and
  `{apiUrl}enquiry/update-status/{id}` (a buyer lead's status). Account deletion
  is a request through the same `enquiry/post`. Never test-submit a listing for approval without
  telling the user (drafts only, deleted after).
  Never widen the guard, turn real leads
  on in development, or send a test enquiry without telling the user first (each one reaches the
  sales team). Anything the app POSTs to or verifies uses `WEB_ORIGIN` (`src/config/web.ts`,
  bare domain: www 301-redirects).
- Release scope is `src/config/features.ts`: production has owner / broker accounts and Post
  Property (real backend since 4 Dec 2026) and hides push (still on mocks); development and
  staging keep everything. `npm run check:bundle` keeps `SMS_*` names out of the bundle.
- **Never call `city/all` or `projects`** (1.4 MB / 1.16 MB). Use `getProjectListing` and
  `STATIC_CITIES`.
  Never call `blog/get-all` either (12 MB): blog search runs on the device over
  `getAllBlogSummaries` (`src/api/domain/blog.ts`).
- **Website source `../my-property-fact/my-property-fact` is read-only.** Trace API calls there;
  never modify, move, or run install/build commands in that folder.
- **No secrets in code.** `EXPO_PUBLIC_*` values ship in the bundle. SMS keys, client secrets and the
  broker internal secret stay on the backend. Tokens only in `expo-secure-store`.
- **Display API data exactly as given.** Report suspicious data to the client; don't "fix" it in code.
- Commits are authored as **MPF APP**; push to `SarbSangha/MPF-APP`.

## Folder rules

| Folder                    | Rule                                                                                                                                   |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/`                | Routes only. Thin: render a feature screen. No fetching, no business logic.                                                            |
| `src/features/<feature>/` | Screens' building blocks and hooks. Features don't import each other.                                                                  |
| `src/components/ui/`      | Design system. No API calls. Tokens only.                                                                                              |
| `src/api/`                | The only code that knows URLs and response shapes. Endpoints validate with Zod.                                                        |
| `src/api/domain/`         | The only place for website-only business rules, each with tests.                                                                       |
| `src/stores/`             | Zustand, client state only (never server data — that's TanStack Query).                                                                |
| `src/theme/`              | Tokens and ThemeProvider.                                                                                                              |
| `src/config/`             | App configuration copied from the website (Home lists, sales number), each with a backend TODO. Generated files say how to regenerate. |
| `src/lib/`                | Thin wrappers around SDKs (storage, i18n, Sentry, analytics, push, deep links). Features never import SDKs directly.                   |

## Design rules

- **Tokens only**: no hex colours, font sizes or spacing numbers in features — use `useTheme()` or
  component props. New colour pairs get a WCAG AA test in `src/theme/__tests__/tokens.test.ts`.
- Direction: **Clarity** everywhere; deep-green header; **gold only for Enquire**; photo hero
  (`ProjectHero`) **only** on project detail.
- Build screens from `src/components/ui`; if something's missing, add it to the system (with
  style-guide entry + test), don't one-off it.
- Every screen: light + dark, screen-reader labels, 48 dp targets, text scaling to 2×, Android
  edge-to-edge (use `Screen`), tablet width cap.
- Follow `docs/design/principles.md` (price formats, states, forms, navigation).

## Coding standards

- TypeScript strict, **no `any`**. Prefer types inferred from Zod schemas.
- Screens never `fetch`: use `src/api/queries.ts` with `useQuery` / `useInfiniteQuery`.
- **Every screen handles loading (Skeleton), empty (EmptyState) and error (ErrorState) states.**
- **Every feature ships with tests**: unit tests for logic, RNTL tests for components; every new
  endpoint gets a Zod schema + fixture test (fixtures = trimmed real GET responses).
- User-facing strings go through i18n (`src/lib/i18n/locales/en.ts`).
- The API's `city` filter takes the city NAME; always go through `toListingQuery` (never build
  listing URLs by hand). Run `npm run parity` after changing listing filters.
- The projects listing is one reusable feature (`src/features/projects/`); new listing pages
  (city, category, SEO) reuse `ProjectListingScreen` with a preset.
- Lists use FlashList; images use `components/ui/Image`.
- API HTML goes through `components/ui/RichText` (never a WebView). SEO URL patterns live only in
  `src/api/domain/seo-listing.ts`; run `npm run parity` after changing it.
- Every lead entry point opens `/enquiry` (one form, `src/features/leads`); never build another
  form. Lead analytics carry no personal data.
- Changing a file in `src/api/schemas` requires bumping `CACHE_SCHEMA_VERSION`
  (`src/api/persisted-cache.ts`); a test enforces it.
- Connectivity comes from `src/lib/network.ts` (expo-network), never from guessing by errors.
- Project screen actions follow `PROJECT_ACTIONS.mode` (`src/config/contact.ts`); tests that
  touch React Query use `settleQueries` from `src/test-utils/render.tsx`.
- Accounts go through the session manager (`authSession()` in `src/stores/auth-store.ts`), never
  a service directly: it owns the tokens (secure store only), refresh and sign-out. Services are
  chosen in `src/config/auth.ts` (mock until backend #2). Code steps use `OtpStep` +
  `src/lib/otp-machine.ts`. A new store holding user data must be cleared in
  `src/stores/user-data.ts` (a test lists the stores).
- Post Property rules (options, which fields a type shows, validation, request body, photo rules)
  live only in `src/api/domain/post-property.ts`; photos go through `src/lib/photos.ts`; the
  draft is `src/stores/listing-draft-store.ts`. Forms use React Hook Form.
- Confirmations use `ConfirmSheet` (themed), never the system `Alert`. No "coming soon" rows or
  placeholder features on shipped screens (stores reject them).
- Form screens use `<Screen keyboard>` (react-native-keyboard-controller); never wrap a screen in
  `KeyboardAvoidingView` (a test fails if one does).
- Push goes through `src/lib/push.ts` and `src/stores/push-sync.ts`; permission is asked only
  after a save or an enquiry, never at launch. A notification's `data.url` is mapped by
  `src/lib/push-link.ts`. See `docs/push.md`.
- Website page text (About, Careers, Contact, Privacy) is generated into
  `src/config/info-content.generated.ts` by `node scripts/generate-info-content.mjs`; the licences
  list by `node scripts/generate-licences.mjs` (re-run after changing dependencies); icons and
  splash by `bash scripts/generate-app-icons.sh`.
- Calculator maths lives only in `src/api/domain/calculators.ts`, tested against the website's
  own results (`src/api/__fixtures__/website-calculators.json`).
- Analytics via `lib/analytics` typed events (one catalogue; every new event needs an example in
  `src/lib/__tests__/analytics.test.ts`). Never send personal data to analytics or Sentry: the
  guard drops events that carry it.

## Commands

```bash
npm start                    # Metro (development build required — not Expo Go)
npm test                     # Jest
npm run lint                 # ESLint
npm run typecheck            # tsc --noEmit
npm run format               # Prettier
npx expo-doctor              # dependency/config health
bash scripts/e2e.sh          # e2e on the emulator, each flow from a cold start (Metro running)
npm run parity               # website ↔ app listing parity (live, GET only, by hand)
npx eas-cli@latest build --profile development --platform android   # cloud dev build
```

Run `npm run lint`, `npm run typecheck` and `npm test` before calling a task done. The pre-commit
hook runs lint-staged + typecheck; CI runs lint, format check, typecheck and tests.

After adding routes, restart Metro if typecheck complains about stale typed routes.

## Testing discipline (E2E and measurements)

- While building, run only the affected Maestro flows (`bash scripts/e2e.sh <word>`).
- Run the full suite once, at the end of a sprint.
- If a flow fails, re-run only that flow once. If it fails again, list it in
  `docs/known-issues.md` and move on.
- Never repeat a full run or a measurement more than twice.
