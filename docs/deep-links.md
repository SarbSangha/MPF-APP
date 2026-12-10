# Deep links

Links to mypropertyfact.in open the matching app screen when the app is installed (Android App
Links, iOS Universal Links), and the website otherwise. Shared links from WhatsApp, Google and
email land on the right project.

## How it works

1. **OS level** — `app.config.ts` declares the website domains:
   - Android: an `intentFilter` for `https://mypropertyfact.in` and `https://www.mypropertyfact.in`
     with `autoVerify: true`. Keep both: links shared from the web use either host. The list lives
     in `src/config/web.ts` (`WEB_HOSTS`) and is repeated in `app.config.ts`; a test keeps them equal.
   - iOS: `associatedDomains: applinks:www.mypropertyfact.in, applinks:mypropertyfact.in`.
2. **Verification** — each OS checks a file on the website proving the site trusts the app (below).
   Until those files are live, Android shows an "Open with" chooser and iOS opens Safari.
3. **Routing** — every incoming link passes through `src/app/+native-intent.tsx`, which calls
   `mapIncomingLink()` in `src/lib/deep-links.ts` (unit-tested). Unknown paths open Home, never
   an error.

App-scheme links also work: `mypropertyfact://project/ace-hanei` (production),
`mypropertyfact-dev://…` (development), `mypropertyfact-staging://…` (staging).

## URL map

| Website URL                                                                                                                                  | App route                                                       | Screen               | Sprint         |
| -------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | -------------------- | -------------- |
| `/`                                                                                                                                          | `/`                                                             | Home tab             | 1              |
| `/{project-slug}` e.g. `/ace-hanei`                                                                                                          | `/project/ace-hanei`                                            | Project detail       | 2–3            |
| `/{type}-in-{city}` e.g. `/flats-in-noida`, `/new-projects-in-gurugram`, `/3-bhk-in-noida`, `/3-bhk-new-projects-in-noida`, `/shop-in-noida` | `/listing/{canonical slug}` e.g. `/listing/shops-in-noida`      | City × type listing  | 2              |
| `/projects`                                                                                                                                  | `/projects/all`                                                 | All projects         | 2              |
| `/projects/{category}` (residential, commercial, new-launches)                                                                               | `/projects/{category}`                                          | Category listing     | 2              |
| `/builder/{slug}`                                                                                                                            | `/builder/{slug}`                                               | Builder              | 3              |
| `/city/{slug}`                                                                                                                               | `/city/{canonical slug}` (gurgaon → gurugram, dwarka → delhi)   | City                 | 2              |
| `/blog`                                                                                                                                      | `/blog`                                                         | Articles & news      | Done           |
| `/blog/{slug}`                                                                                                                               | `/blog/{slug}`                                                  | Article              | Done           |
| `/about-us` · `/contact-us` · `/privacy-policy` · `/join-our-team`                                                                           | `/about` · `/contact` · `/privacy` · `/careers`                 | Content pages        | 5              |
| `/emi-calculator` · `/home-loan-calculator` · `/locate-score`                                                                                | `/calculator` · `/calculator?tab=eligibility` · `/locate-score` | Tools                | 5 · 3 Dec 2026 |
| `/account`                                                                                                                                   | `/profile`                                                      | Profile tab          | 4–5            |
| `/properties` · `/properties/{title}-{id}`                                                                                                   | `/properties` · `/properties/{id}`                              | Properties by owners | 4 Dec 2026     |
| `/portal/*`, `/admin/*`, `/landing-pages/*`, `/eldeco-*`, web stories, anything else                                                         | `/`                                                             | Home                 | —              |

**Project vs listing**: both live at the website root. A slug is a listing only when
`parseSeoListingSlug` (`src/api/domain/seo-listing.ts`, one tested table of every website pattern)
recognises it: a hub (`flats`, `apartments`, `new-projects`, `commercial-property`, `offices-and-shop`),
a configuration (`{n}-bhk`, `1-rk-studio`, `plot`, `villa`, `{n}-br-villa`, `shops`, `office`, `kiosk`,
`food-court`, `restaurant`, `showroom`, `sco-plots`, plural forms accepted) or `{n}-bhk-{category}`,
followed by `-in-{known city}`. Everything else is a project (`/life-in-harmony` → project). Query
strings (`?utm_source=…`) are ignored.

## Files the website must host

Both files must be served over HTTPS **without redirects**, with `Content-Type: application/json`,
on **both** `www.mypropertyfact.in` and `mypropertyfact.in`. In the Next.js site they go in
`public/.well-known/` (the website team adds them — this repo never edits the website).

> **The www redirect matters here.** `https://www.mypropertyfact.in/…` answers with a **301** to
> `https://mypropertyfact.in/…` (Cloudflare; checked 14 Oct 2026). Android does **not** follow
> redirects when it verifies App Links: if `www.mypropertyfact.in/.well-known/assetlinks.json`
> redirects, verification fails for the www host, and on older Android versions for the whole
> app. So `assetlinks.json` (and `apple-app-site-association`) must be served directly, with a
> 200, on **both** `mypropertyfact.in` and `www.mypropertyfact.in`: exclude `/.well-known/*` from
> the Cloudflare www → bare-domain redirect. Check both hosts with the Google statement list API
> (bottom of this page).

### Android — `/.well-known/assetlinks.json`

```json
[
  {
    "relation": ["delegate_permission/common.handle_all_urls"],
    "target": {
      "namespace": "android_app",
      "package_name": "in.mypropertyfact.app",
      "sha256_cert_fingerprints": ["<PLAY APP SIGNING KEY SHA-256>", "<EAS UPLOAD KEY SHA-256>"]
    }
  },
  {
    "relation": ["delegate_permission/common.handle_all_urls"],
    "target": {
      "namespace": "android_app",
      "package_name": "in.mypropertyfact.app.dev",
      "sha256_cert_fingerprints": [
        "75:00:1A:10:97:60:85:2C:60:CB:E1:93:BA:67:34:D6:31:31:19:43:69:02:A6:28:34:85:E1:80:E0:22:5B:7B"
      ]
    }
  }
]
```

- The **development** fingerprint above is the EAS-generated keystore of the `development`
  profile (read from the APK with `apksigner verify --print-certs`). Remove this entry before
  launch if you don't want development builds to open links.
- The **production** fingerprints come from Google Play Console → Setup → App integrity
  (App signing key) once the app is uploaded, plus the EAS upload key
  (`npx eas-cli credentials -p android`). Add the staging package `in.mypropertyfact.app.staging`
  the same way if testers need it.

### iOS — `/.well-known/apple-app-site-association` (no file extension)

```json
{
  "applinks": {
    "details": [
      {
        "appIDs": ["<TEAM_ID>.in.mypropertyfact.app"],
        "components": [
          { "/": "/portal/*", "exclude": true },
          { "/": "/admin/*", "exclude": true },
          { "/": "/api/*", "exclude": true },
          { "/": "/landing-pages/*", "exclude": true },
          { "/": "/*" }
        ]
      }
    ]
  }
}
```

- `<TEAM_ID>` is the Apple Developer Team ID (Membership page), available once the Apple
  Developer account is active.
- iOS supports exclusions, so the broker portal and admin stay on the web. Android cannot exclude
  paths; the app sends those links to Home instead.

## Testing

```bash
# Android, before verification (explicit package skips the chooser)
adb shell am start -a android.intent.action.VIEW \
  -d "https://www.mypropertyfact.in/ace-hanei" in.mypropertyfact.app.dev

# Check verification state after the files are live
adb shell pm get-app-links in.mypropertyfact.app.dev

# Google's checker
https://digitalassetlinks.googleapis.com/v1/statements:list?source.web.site=https://www.mypropertyfact.in&relation=delegate_permission/common.handle_all_urls
```

- Unit tests: `src/lib/__tests__/deep-links.test.ts` covers every row of the URL map.
- iOS: open a link from Notes or Messages on a device with the development build once the Apple
  account and AASA file exist (Universal Links don't work from the Safari address bar).

## Status (Sprint 0)

| Item                                                                                                                                                                                          | Status                                                                                                                                                                                                                                                                                      |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| App config (intent filters, associated domains)                                                                                                                                               | Done                                                                                                                                                                                                                                                                                        |
| URL → route mapping + tests                                                                                                                                                                   | Done                                                                                                                                                                                                                                                                                        |
| `mypropertyfact.in/ace-hanei` opens `project/ace-hanei`; `/flats-in-noida` opened `listing/flats/noida` (Sprint 2: `listing/flats-in-noida`, re-verified with `/3-bhk-new-projects-in-noida`) | **Verified 12 Oct 2026** on the Pixel 8 / Android 16 emulator (EAS development build, explicit-package command above). `pm get-app-links` shows both domains with `AutoVerify=true`, state `none` until assetlinks.json is live. Screenshots: `docs/design/screens/android-deeplink-*.webp` |
| `assetlinks.json` on the website                                                                                                                                                              | **Website team** — needs the Play signing fingerprint for production                                                                                                                                                                                                                        |
| `apple-app-site-association` on the website                                                                                                                                                   | **Website team** — needs the Apple Team ID                                                                                                                                                                                                                                                  |
