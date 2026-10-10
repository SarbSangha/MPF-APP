@AGENTS.md

# My Property Fact — mobile app

Native Android/iOS app for mypropertyfact.in (real-estate listings and lead generation, India).
Every website feature is rebuilt as a native screen — never wrap website pages in a WebView
(Apple guideline 4.2).

## Related code

- Website (Next.js 15): `../my-property-fact/my-property-fact` — read it to find the API
  endpoints, request params and response shapes each page uses (`NEXT_PUBLIC_API_URL` calls).
- Backend API: `EXPO_PUBLIC_API_URL` (https://apis.mypropertyfact.in/api/v1/). The app talks
  only to this API. New endpoints (OTP login, saved projects, device tokens, delete account)
  are added by the backend team.

## Stack

- Expo SDK 57, Expo Router (routes in `src/app/`), TypeScript strict
- Data: TanStack Query (`src/lib/query-client.ts`) over `src/lib/api.ts` — no fetch calls in screens
- Lists: `@shopify/flash-list`; images: `expo-image`
- Tokens and secrets on device: `expo-secure-store` only (never AsyncStorage)

## Folder layout

- `src/app/` — routes/screens only
- `src/features/<feature>/` — feature components, hooks and API queries (projects, search,
  leads, builders, blog, auth, post-property)
- `src/components/` — shared UI (design-system components)
- `src/lib/` — config, API client, utilities

## Rules

- No secrets in the app. `EXPO_PUBLIC_*` values ship in the bundle. SMS keys, client secrets
  and the broker internal secret stay on the backend.
- Support small Android phones (360 dp) up to tablets; light and dark mode.
- Accessibility: labels on interactive elements, 44 pt touch targets, AA contrast, dynamic text.
- Run `npm run lint` and `npm run typecheck` before calling a task done.
