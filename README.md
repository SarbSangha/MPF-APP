# My Property Fact — mobile app

Native Android and iOS app for [mypropertyfact.in](https://www.mypropertyfact.in): new
residential and commercial projects across India, with enquiries straight to the sales team.
React Native 0.86 on Expo SDK 57, TypeScript, Expo Router. It reads the website's existing API.

> **Production API: GET requests only during development.** Never submit a form or call
> POST/PUT/DELETE against `apis.mypropertyfact.in` — it creates real leads.

## Setup

### 1. Tools

| Tool           | Version | Notes                                                                |
| -------------- | ------- | -------------------------------------------------------------------- |
| Node.js        | 24.11.1 | Same as CI and EAS (`eas.json`)                                      |
| Git            | any     | Commit identity for this repo: `MPF APP`                             |
| Android Studio | latest  | SDK + an emulator (Pixel 8, Android 16 / API 36). Set `ANDROID_HOME` |
| Expo account   | —       | `npx eas-cli@latest login` (cloud builds)                            |
| Maestro        | 2.11+   | End-to-end tests (optional) — needs Java 17+                         |
| JDK 17         | —       | Only for **local** native builds; EAS cloud builds don't need it     |

iOS needs a real iPhone with a development build (EAS) — a Mac is not required.

### 2. Install

```bash
git clone https://github.com/SarbSangha/MPF-APP.git
cd MPF-APP
npm ci
cp .env.example .env.local      # public API URLs; no secrets
```

### 3. Get a development build on the emulator

The app uses native modules (MMKV, Sentry), so **Expo Go won't work** — use a development build.

```bash
# Cloud build (recommended; ~15 min, no local Android toolchain needed)
npx eas-cli@latest build --profile development --platform android
# then install the APK from the link EAS prints:
adb install -r <downloaded>.apk

# …or build locally (needs JDK 17 + Android SDK)
npm run android
```

Rebuild only when native config changes (`app.config.ts` plugins, intent filters, new native
libraries). JavaScript changes just need Metro.

### 4. Run

```bash
npm start                         # Metro dev server
adb reverse tcp:8081 tcp:8081     # emulator → Metro
# open "My Property Fact (Dev)" on the emulator, or:
adb shell am start -a android.intent.action.VIEW \
  -d "mypropertyfact-dev://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081"
```

Useful development links (Home tab also lists every screen in development builds):

- Style guide: `mypropertyfact-dev://dev/components` (`?scheme=dark`)
- A project: `mypropertyfact-dev://project/ace-hanei`
- A website URL: `adb shell am start -a android.intent.action.VIEW -d "https://www.mypropertyfact.in/ace-hanei" in.mypropertyfact.app.dev`

## Commands

```bash
npm start              # Metro
npm run android        # local native build + run (JDK 17)
npm test               # Jest + React Native Testing Library
npm run lint           # ESLint
npm run typecheck      # tsc --noEmit
npm run format         # Prettier (format:check in CI)
npx expo-doctor        # dependency/config health
npm run parity         # website ↔ app listing parity (live, GET only)
bash scripts/e2e.sh    # end-to-end, each flow from a cold start (dev build + Metro running)
```

A pre-commit hook runs lint-staged and the typecheck. GitHub Actions runs lint, format check,
typecheck and tests on every push and pull request.

## Environments

|             | App name                   | App ID                          | Scheme                   | Build                   |
| ----------- | -------------------------- | ------------------------------- | ------------------------ | ----------------------- |
| development | My Property Fact (Dev)     | `in.mypropertyfact.app.dev`     | `mypropertyfact-dev`     | `--profile development` |
| staging     | My Property Fact (Staging) | `in.mypropertyfact.app.staging` | `mypropertyfact-staging` | `--profile staging`     |
| production  | My Property Fact           | `in.mypropertyfact.app`         | `mypropertyfact`         | `--profile production`  |

All three can be installed side by side. `APP_ENV` selects the variant (`app.config.ts`); URLs come
from `EXPO_PUBLIC_*` env vars (`.env.local` locally, `eas.json` in the cloud). There is no staging API
yet, so every environment reads production.

## Project layout

```
src/
  app/            Expo Router routes only (tabs, stack screens, +native-intent for deep links)
  features/       Feature code: screens' building blocks, hooks (shell, dev, home, search, …)
  components/ui/  Design system (tokens only)
  api/            HTTP client, Zod schemas, endpoints, queries, domain rules
  stores/         Zustand client state (selected city, …)
  theme/          Design tokens, ThemeProvider
  lib/            env, storage, i18n, analytics, crash reporting, push, deep links
  utils/ hooks/ types/ test-utils/
docs/             API inventory, architecture, design, deep links, decisions (ADRs)
.maestro/         End-to-end flows
```

Read next: [CLAUDE.md](CLAUDE.md) (rules), [docs/architecture.md](docs/architecture.md),
[docs/api-inventory.md](docs/api-inventory.md), [docs/design/system.md](docs/design/system.md),
[docs/deep-links.md](docs/deep-links.md).

## Crash reporting (Sentry)

The DSN is read from `EXPO_PUBLIC_SENTRY_DSN` and is **never committed**. Set it once per EAS
environment (staging builds use the `preview` environment), then rebuild:

```bash
npx eas-cli@latest env:set --name EXPO_PUBLIC_SENTRY_DSN --value "<dsn>" --environment preview --visibility sensitive
npx eas-cli@latest env:set --name EXPO_PUBLIC_SENTRY_DSN --value "<dsn>" --environment production --visibility sensitive
```

To confirm a staging build reports: open `mypropertyfact-staging://dev/crash-test`, tap "Send test
error", and look for "MPF test error …" in Sentry. Without a DSN the error is printed to the device
log instead (`adb logcat | grep "\[crash\]"`). Development builds never report.

## Generated config

```bash
node scripts/generate-top-developers.mjs   # Home developer row (website order)
node scripts/generate-builder-logos.mjs    # builder slug → logo map for the builders directory
```

Both read the heavy builders endpoint once (GET) so the app never has to. Re-run when builders or
logos change on the website.

## Accounts, saved sync and Post Property (mock until the backend has app endpoints)

Login, profile, delete account, saved-project sync and Post Property run on mock services
(`src/config/auth.ts`). Nothing is sent anywhere; accounts live on the device.

- Login code in development and staging builds: **2468**. Production builds refuse the mock.
- Any valid Indian mobile number creates a test account; it survives logout and restarts.
- Logout clears saved projects, recent items, enquiries and the listing draft from the phone;
  saved projects return from the (mock) account at the next login.
- Post Property: six steps, draft saved on the phone after each one, photos from the camera or
  gallery (needs the development build with `expo-image-picker`). Submitted listings show under
  Post → My listings as "Under review".

## Lead forms (mock until the backend has app lead endpoints)

Every form (Enquire, Get price, Brochure, Request callback, Expert Advice) runs against
`MockLeadService` (`src/config/leads.ts` → `service: 'mock'`). Nothing is sent anywhere, and
`src/api/write-guard.ts` refuses any non-GET request to the live API in the app and in Jest.

- OTP code in development and staging builds: **2468** (shown on the OTP step). Production builds
  have no mock code.
- Development builds show "Mock result" chips on the form to try the server-error and offline states.

## End-to-end tests (Maestro)

```bash
# once per emulator: let the dev build open mypropertyfact.in links (until assetlinks.json is live)
adb shell pm set-app-links-user-selection --user 0 --package in.mypropertyfact.app.dev true all

npm start                                  # Metro, then: adb reverse tcp:8081 tcp:8081
maestro test .maestro                      # all flows (12 Oct 2026, Sprint 2: 7/7 passed in 4 min)
```

- Give the emulator **4 GB RAM** (Device Manager → Edit → RAM; cold boot). With ~2.5 GB, Maestro's
  on-device driver plus the debug build drops the adb connection ("device offline").
- Opt out of Maestro's anonymous analytics: set `MAESTRO_CLI_NO_ANALYTICS=1`.

## Troubleshooting

- **"There was a problem loading the project" / can't connect to localhost** — run
  `adb reverse tcp:8081 tcp:8081` again (it resets when adb restarts) and reload.
- **Typecheck errors like `"/" is not assignable…` after adding routes** — Expo's generated
  route types are stale. Restart `npm start` (or delete `.expo/types/router.d.ts` and restart).
- **Port 8081 in use** — an old Metro is still running; stop it before `npm start`.
- **Font warnings** — fonts load at start-up from `assets/fonts`; restart Metro after adding fonts.
