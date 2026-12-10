# API inventory — My Property Fact

Source of truth for what the app can read from the backend. Built in Sprint 0 (10 Oct 2026) by:

1. Tracing every API call in the website source (`../my-property-fact/my-property-fact`, read-only).
2. Probing the production API with **GET requests only**. No POST/PUT/DELETE was sent and no form
   was submitted. Write endpoints below are documented from the website code, not tested.

**Base URL:** `https://apis.mypropertyfact.in/api/v1/` (Spring Boot backend, JSON).
**Images:** `https://apis.mypropertyfact.in/api/v1/get/images/{folder}/…` (see [Images](#images)).

All endpoints below are public (no auth) unless marked 🔒.

---

## 1. Catalog / reference data

| Endpoint                       | Returns                                                                              | Size                   | Notes                                                                                                                            |
| ------------------------------ | ------------------------------------------------------------------------------------ | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `GET city/all`                 | `City[]` (33)                                                                        | **1.4 MB**             | Each city carries a ~70 KB `cityDescription` HTML. Too heavy for app start — see Missing #1.                                     |
| `GET city/get/{slug}`          | `CityDetail` (city + `projectList` + `localities`)                                   | 196 KB (Noida)         | Still includes the 75 KB description.                                                                                            |
| `GET project-types/get-all`    | `[{ id, projectTypeName, slugUrl }]` (3)                                             | 196 B                  | Residential, Commercial, New Launches (`new-launches`).                                                                          |
| `GET project-types/get/{slug}` | type + full `projectList`                                                            | **1 MB** (residential) | Not paginated. Use the listing endpoint instead.                                                                                 |
| `GET project-status`           | `[{ id, statusName, code, description, active }]` (6)                                | 613 B                  | Codes: `COMPLETED`, `READY_TO_MOVE`, `NEW_LAUNCHED`, `UNDER_CONSTRUCTION`, `ULTRA_LUXURY`, `FEATURED`.                           |
| `GET builder/get-all`          | `{ builders: [{ id, builderName, slugUrl }], response }` (607)                       | 43 KB                  | Light list — use for directory/search.                                                                                           |
| `GET builder/get-all-builders` | full builders (desc, logo, meta) (607)                                               | 733 KB                 | Avoid in app.                                                                                                                    |
| `GET amenity/get-all`          | `[{ id, title, altTag, amenityImageUrl, status }]` (138)                             | 29 KB                  | Master amenity icons.                                                                                                            |
| `GET nearby-benefit/get-all`   | `[{ id, benefitName, benefitIcon, altTag }]` (19)                                    | 3 KB                   | Icons for "location benefits" (matched by name, fuzzy).                                                                          |
| `GET floor-plans/get-all`      | `[{ projectId, projectName, plans: [{ id, planType, areaSqft, areaSqMt }] }]` (1619) | 369 KB                 | Website uses it to validate BHK URL slugs. Not needed in app.                                                                    |
| `GET testimonial/get-active`   | `[{ id, clientName, clientRole, projectId, projectName, testimonialText }]` (9)      | 5 KB                   | Not used: the website Home now hard-codes 9 stories with headings and stars; the app copies them (`src/config/testimonials.ts`). |

`City` shape:

```ts
{ id, stateId, countryId, districtId, cityName, stateName, countryName, slugURL,
  cityDescription /* HTML, ~70 KB */, cityImage: null, monumentName, monumentImage,
  cityHighlights, isActive, metaTitle, metaKeywords, metaDescription,
  projectList: null | ProjectSummary[], localities: [{ id, localityName }] }
```

## 2. Projects

### `GET projects/get-projects-in-parts` — paginated listing ✅ primary app endpoint

Used by the website `/projects` page. **Server-side filtering, sorting, pagination and search all work.**

| Param                | Values (verified)                                                                                                                                                                                        | Example → total      |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| `page`               | 1-based                                                                                                                                                                                                  | —                    |
| `limit`              | page size                                                                                                                                                                                                | —                    |
| `city`               | city slug, case-insensitive. `gurgaon` = `gurugram` (369 both); `delhi` → **0**, `dwarka` → 1 (not merged)                                                                                               | `noida` → 159        |
| `budget`             | `Under 50 Lakhs*` (145), `Up to 1Cr*` (591), `1-3 Cr*` (613), `3-5 Cr*` (139), `Above 5 Cr*` (116) — website labels, asterisk included; all five verified. App sends these (`src/api/domain/budget.ts`). | `Up to 1Cr*` → 591   |
| `bhkType`            | `1 RK`, `1 BHK` … `5 BHK`, `Villa`, `Plots`                                                                                                                                                              | `3 BHK` → 1115       |
| `configType`         | `office`, `shops`, `showroom`, `food-court`, `kiosk`, `restaurant`, `sco-plots`                                                                                                                          | `shops` → 114        |
| `projectStatus`      | status **name** (`New Launched`, `Ready To Move`, …). Codes such as `NEW_LAUNCHED` return 0.                                                                                                             | `New Launched` → 361 |
| `tab`                | `all`, `residential`, `commercial`                                                                                                                                                                       | `residential` → 1465 |
| `quick`              | `ready`, `new`, `under-construction`, `ultra-luxury`                                                                                                                                                     | `new` → 361          |
| `sort`               | `relevance` (default), `price-low`, `price-high`, `newest`                                                                                                                                               | works                |
| `q`                  | free-text search (project / builder / locality)                                                                                                                                                          | `ace` → 39           |
| `suggest`            | `true` for typeahead                                                                                                                                                                                     | —                    |
| `projectId` / `slug` | pin one project to the top                                                                                                                                                                               | —                    |

Response:

```ts
{ page, limit, total, totalPages,
  projects: ProjectSummary[],
  quickFilterCounts: { ready, new, 'under-construction', 'ultra-luxury' } }
```

Hidden builders (Ashiana) are already excluded here: `q=ashiana` → 0, and `total` is 1614 versus
1619 in `GET projects`.

### `ProjectSummary` (listing cards)

```ts
{ id, projectName, slugURL,
  projectPrice: string,          // crores as a string: "1.88" = ₹1.88 Cr, "0.65" = ₹65 L,
                                 // or "Price on Request" / "Price on request"
  projectLocality, projectAddress, cityName, citySlug, builderName, builderSlug,
  projectConfiguration: string,  // free text: "2 BHK , 3 BHK" or "3 BHK-3650 sq.ft, 4 BHK-4300 sq.ft"
  projectStatusName,             // "Under Construction" | "Ready To Move" | "New Launched" | "Completed" | "Ultra Luxury"
  propertyTypeName,              // "Residential" | "Commercial"
  status: boolean,
  projectThumbnailImage, projectLogo, projectBannerImage,   // filenames under properties/{slug}/
  createdAt, updatedAt,
  locationBenefits?: LocationBenefit[], galleryImageNames?: string[] }  // only in get-projects-in-parts
```

### Other project endpoints

| Endpoint                     | Notes                                                                                                                                    |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `GET projects/get/{slug}`    | Full project detail (≈10 KB). Unknown slug → **HTTP 400** (not 404) with `{ error, message, timestamp, status }`.                        |
| `GET projects`               | Every project, unpaginated (1619 rows, **1.16 MB**). Website loads this client-side for city/BHK listing pages. **App must not use it.** |
| `GET public/properties`      | Owner-posted (user) listings — `{ success, count, properties[] }`. Ignores `page`/`size` (returns all 155, 100 KB).                      |
| `GET public/properties/{id}` | One owner listing.                                                                                                                       |

### `ProjectDetail` (`projects/get/{slug}`)

```ts
{ id, projectName, slugURL, projectLocality, projectConfiguration, projectPrice,
  reraNo, reraQr: null, reraWebsite,
  ivrNo,                          // project-specific call number, e.g. "8920024793"
  propertyTypeName, propertyTypeId, projectStatusId,   // NOTE: status *name* not included
  projectLogo, projectThumbnailImage,
  locationMap,                    // an IMAGE filename, not coordinates
  amenityDesc, floorPlanDesc, locationDesc, projectWalkthroughDescription,  // HTML
  amenities: [{ id, title, altTag, image }],
  desktopImages: [{ desktopImage, desktopAltTag }],
  mobileImages: [{ mobileImage, mobileAltTag }],
  galleryImages: [{ id, imageName, altTag }],
  floorPlans: [{ planType, areaSqFt, areaSqMt }],    // NOTE: no price per plan, no plan image
  locationBenefits: [{ benefitName, distance }],
  faqs: [{ id, question, answer }],
  builder: { id, builderName, builderDescription, slugURL, builderLogo },
  metaTitle, metaKeyword, metaDescription,
  state, city, country, cityId, stateId, countryId,   // all null in sample
  createdAt, updatedAt }
```

## 3. Builders

| Endpoint                 | Notes                                                                                                                                                           |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET builder/get/{slug}` | `{ id, builderName, slugURL, builderDescription, builderLogo, developerGalleryImageNames, projectList: ProjectSummary[], meta… }` (11 KB for ACE, 14 projects). |

## 4. Listing / SEO pages (`/flats-in-noida`, `/3-bhk-flats-in-noida`, …)

On the website these are **one catch-all route** (`app/(projects)/[slug]`) that decides whether a
slug is a project or a listing page. Listing hubs: `new-projects-in-{city}`, `apartments-in-{city}`,
`flats-in-{city}`, `commercial-property-in-{city}`, `offices-and-shop-in-{city}`, plus compound
`{bhk|config}-…-in-{city}` forms.

The website filters `GET projects` (1.16 MB) in the browser. **The app should map each pattern to
`get-projects-in-parts`** instead: `flats-in-noida` → `city=noida&tab=residential`,
`3-bhk-flats-in-noida` → `city=noida&bhkType=3 BHK`, `shops-in-noida` → `city=noida&configType=shops`.
The mapping rules live in the website's `lib/listingProjectsViewConfig.js` and `lib/listingFloorValidation.js`.

| Endpoint                                            | Notes                                                                                  |
| --------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `GET listing-page-contents/get-by-slug?slug={slug}` | Admin-written SEO intro/body HTML. Returns `{}` for `flats-in-noida` (no content yet). |
| `GET listing-page-faqs/get/{slug}`                  | FAQ list. Returns `[]` for `flats-in-noida`.                                           |

## 5. Blog

| Endpoint                                                    | Notes                                                                                                           |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `GET blog/get?page={0-based}&size={n}&from=blog&search={q}` | Spring `Page<BlogSummary>`: `{ content[], totalElements (246), totalPages, number, size, first, last, empty }`. |
| `GET blog/get/{slug}`                                       | Full post; `blogDescription` is HTML (~10 KB).                                                                  |
| `GET blog-category/get-all`                                 | 7 categories, every one with `noOfBlogs: 0` (12 Oct 2026); the website's blog has no category filter.           |
| `GET blog/get-all`                                          | **Never call: 12 MB** (every post with its body). The website calls it on its server for search.                |

`BlogSummary`: `{ id, blogTitle, slugUrl, blogImage, authorName, blogCategory, categoryId, cityId, cityName, blogMetaDescription, createdAt, scheduledPublishAt, status }`.

Verified 12 Oct 2026 (Sprint 4):

- **`search` does not filter**: `blog/get?search=noida` returns all 246 summaries whatever the term
  (and ignores `size`). The website searches on its own server over `blog/get-all`, matching title
  or meta description from 2 characters. The app does the same match on the device over
  `blog/get?page=0&size=500` (all 246 summaries, 154 KB, no bodies). Backend ask: #26.
- List rows carry `status: 0` and an empty `blogDescription`; the detail has `status: 1`. No FAQ
  list is returned for posts, so the app shows none (the website's FAQ block is empty too).
- The post body is CMS HTML (`h1`–`h3`, `p`, `ul`, `a`, `strong`, tables in some posts); the website
  turns body `h1` into `h2` and builds the table of contents from the `h2`s.

## 5b. Mock services in the app (Sprint 4)

Nothing below is called on the live API. Each is an interface with a mock (development and staging
only; refuses in production builds) and an API stub documenting the expected contract.

| Service        | Where              | Config                | Backend ask |
| -------------- | ------------------ | --------------------- | ----------- |
| Leads + OTP    | `src/api/leads`    | `src/config/leads.ts` | #3          |
| Accounts + OTP | `src/api/auth`     | `src/config/auth.ts`  | #2          |
| Saved projects | `src/api/saved`    | `AUTH.savedSync`      | #5, #29     |
| Post Property  | `src/api/listings` | `AUTH.listings`       | #28         |

The mock accounts, their saved projects and their listings live on the device
(`src/api/mock-backend.ts`, MMKV), so an account survives logout and restarts like a real one.

## 5c. Website analytics and info pages (Sprint 5, 13 Oct 2026)

- **Analytics on the website**: GA4 `G-QCFJENDW3M`, Google Tag Manager `GTM-WL4BBZM8`, four Google
  Ads tags (`AW-11480562062`, `AW-16457709652`, `AW-17708520580`, `AW-17892647835`) and Microsoft
  Clarity. No Meta pixel. The app logs to a debug sink until a Firebase project exists (question 30).
- **Info pages** (About, Careers, Contact, Privacy) are static text in the website's code, not in
  the API. Job openings are `_global_components/job-description.json` (5 roles). There is no
  Terms page, no Disclaimer page and no Compare feature.
- **Careers application**: the website POSTs a form with a CV to `career` (multipart). The app
  offers "Apply by email" instead and never writes to the API.
- **Calculators**: `/emi-calculator` (EMI) and `/home-loan-calculator` (loan eligibility).
- **Locate Score** (`/locate-score`, app: Tools → Locate Score, 3 Dec 2026): a separate scoring
  service, not the MPF API, at `https://location-intelligence1.onrender.com/` (the website's
  `.env.local` has a cut-off value, `https://location-`; the URL was read from the live site's
  scripts). `POST api/input` with `{ city, sector }` (city name, locality name) returns
  `{ id, status: "pending" }`; `GET api/reply/{id}` is polled (1.5 s, up to 60 times) until
  `status: "done"` with `result` (score out of 1000, grade, six LOCATE categories with notes,
  strengths, watch-outs, recommendations, verdict, nearby landmarks) or `error`. Not a lead: no
  personal data is sent. Each request makes the service compute a report, so the app caches each
  city + locality for a day and never retries on its own. The service sleeps when idle (Render):
  the first request after a pause took 28 s. Use approved by the user on 3 Dec 2026 (one test
  request, Noida / Sector 150, fixture `__fixtures__/locate-score-reply.json`). Localities come
  from `city/get/{slug}`. The report text is generic ("…has locality-level demand linked to city
  economic fundamentals"); shown as given (question below). The website's `LocateScore.json` (26
  hand-written city reports) is unused by the website and by the app.

## 6. Write endpoints (documented from code — **not called**)

| Endpoint                                                                       | Used for                                                          | Body (from website code)                                                                                                                                               |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST enquiry/post`                                                            | All lead forms (Enquire, Callback, Site visit, Brochure, Chatbot) | `{ name, email, phone, message, enquiryFrom, projectLink, pageName, metadataJson, whatsapp? }` → `{ isSuccess: 1 }`                                                    |
| `POST public/properties/lead`                                                  | Lead on an owner-posted property                                  | —                                                                                                                                                                      |
| `POST career`                                                                  | Job application with CV                                           | multipart                                                                                                                                                              |
| 🔒 `POST/PUT user/property-listings[/{id}]`                                    | Post Property (owner portal)                                      | multipart: `images[]` + JSON part (`approvalStatus: "PENDING"`, `isUserSubmitted: true`, property fields). Website authenticates with **cookies** (`withCredentials`). |
| 🔒 `GET user/property-listings`                                                | My listings                                                       |                                                                                                                                                                        |
| 🔒 `GET enquiry/get-user-leads`                                                | Owner's received leads                                            |                                                                                                                                                                        |
| 🔒 `GET users/me`, `GET/POST user/activity`                                    | Profile, activity                                                 | `Authorization: Bearer {token}`                                                                                                                                        |
| `POST app/auth/send-otp`, `POST app/auth/verify-otp`                           | Old phone login (component no longer used on the site)            | `{ phoneNumber }`, `{ phoneNumber, otp }` → `accessToken`, refresh token                                                                                               |
| `POST app/auth/google`                                                         | Google sign-in                                                    | `{ token }`                                                                                                                                                            |
| `POST app/auth/logout`                                                         |                                                                   |                                                                                                                                                                        |
| `POST app/auth/phone/{send-otp,website,login,register}`                        | **Current** website + broker login                                | Requires server-only header `X-Broker-Auth-Secret` — called only from the website's Next.js server.                                                                    |
| `POST public/search-event`, `POST public/site-traffic`, `POST public/ip-track` | Website analytics beacons                                         |                                                                                                                                                                        |

### How OTP works today (important for the app)

- **Lead-form OTP** (`/api/lead/send-otp`, `/api/lead/verify-otp`) runs on the **website's own Next.js
  server**: it generates the OTP, keeps it in server memory (5 min TTL, 5 attempts), and sends SMS with
  server-only SMS keys. The backend never sees it. `enquiry/post` accepts a lead **without any proof
  that the OTP was verified**.
- **User login** (`/api/auth/website/*`, `/api/broker/*`) also runs on the website server, which adds
  the secret `X-Broker-Auth-Secret` before calling the backend.
- The app cannot hold the login secret, so it **cannot reuse login**. See Missing #2. The lead OTP
  routes need no secret, so the app **can** use them (next section).

### Lead OTP through the website's routes ("Option A", 14 Oct 2026 — built, switched OFF)

Read from the website source only (`app/api/lead/{send,verify}-otp/route.js`, `lib/leadOtpStore.js`,
`lib/leadOtpSms.js`, `lib/leadOtpClient.js`, `middleware.js`, `next.config.js`); no request was made.

|                                                 |                                                                                                                                                                                                                                                                                               |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Send                                            | `POST https://mypropertyfact.in/api/lead/send-otp`, JSON `{ "phone": "9811022233" }` (10 digits; the site normalises +91/0). 200 `{ success: true, message: "OTP sent successfully" }`; 400 phone rule; 429 "Please wait Ns before requesting another OTP"; 503 SMS not configured; 500 other |
| Verify                                          | `POST https://mypropertyfact.in/api/lead/verify-otp`, JSON `{ "phone", "otp": "1234" }`. 200 `{ success: true, message: "OTP verified" }`; 400 "OTP expired or not sent" / "OTP has expired" / "Too many incorrect attempts" / "Invalid OTP" / "Please enter the OTP"                         |
| Code                                            | 4 digits (`1000–9999`), single use (deleted when verified)                                                                                                                                                                                                                                    |
| Expiry                                          | 5 minutes; resend cooldown 30 s per phone; 5 wrong attempts then a new code is needed                                                                                                                                                                                                         |
| Origin/Referer, CSRF, captcha, cookies, session | **None.** The middleware matches `/api/*` but only rewrites invalid public paths and skips IP tracking for `/api/`; CORS/CSP headers don't apply to a native app                                                                                                                              |
| Proof                                           | Verify returns **no token**; `enquiry/post` doesn't ask for one. Verification only gates the form, exactly as on the website                                                                                                                                                                  |
| Store                                           | In memory of one Next.js process (pm2, single instance, `ci-cd.yml`). Works as is; codes in flight are lost when the site is redeployed. If the site ever runs several instances, verify may hit a process that never sent the code                                                           |

**Slow answers:** send-otp replies only after the SMS provider has answered, which took well over
15 s on the first staging test (14 Oct 2026); the SMS arrived late. The app waits up to 60 s and,
if there is still no answer, shows the code screen anyway (the code exists once the request
arrived). Worth raising with the client: the website could answer first and send the SMS after.

**A mobile app can call both routes as is.** No website change is needed. Worth raising with the
client (not blocking): there is no per-IP or global rate limit, only 30 s per phone, so anyone can
make the site text any number (SMS cost) — that is already true for the website.

**Host: the bare domain.** `https://www.mypropertyfact.in/…` answers with a 301 to
`https://mypropertyfact.in/…` (one HEAD, 14 Oct 2026); a POST must not go through it. HEAD on
`https://mypropertyfact.in/api/lead/send-otp` → 405, no `Location` (the route exists, POST only).
The app's canonical origin is `WEB_ORIGIN` in `src/config/web.ts`; share links may keep www.

**On only in staging** (`LEADS.otpByEnv`), and there only for the numbers in the EAS variable
`OTP_TEST_NUMBERS` (environment `preview`, visibility sensitive, comma-separated). Any other number
gets "Test build: OTP disabled for this number" and no SMS. Development and production use mock
codes. Set or change the numbers (never in a file — a phone number is personal data):

```bash
npx eas-cli@latest env:create --environment preview --name OTP_TEST_NUMBERS --value <numbers> --visibility sensitive
npx eas-cli@latest env:update --environment preview --variable-name OTP_TEST_NUMBERS --value <numbers>
```

They end up in the staging APK (`extra.otpTestNumbers`), so share staging builds only with testers.

**Real leads (v1.0, built OFF, 14 Oct 2026):** `EnquiryPostSubmitter`
(`src/api/leads/enquiry-post.ts`) posts the website's enquiry body to `enquiry/post` after the
website OTP, like the website. `LEADS.realEnquiriesByEnv`: ON in staging and production since
1 Dec 2026 (the user confirmed the sales team expects app leads), off in development. The guard then allows exactly
`{apiUrl}enquiry/post` and nothing else on the API.

In the app: `ApiOtp` / `WebsiteOtpLeadService` (`src/api/leads/website-otp.ts`) behind
`LEADS.otp` (`"mock"` = off). When on, codes come from the website and the **enquiry still goes to
the mock**. The write guard lets through POST to exactly those two URLs, only while `LEADS.otp` is
`"website"`; in production builds the service refuses before sending, because the mock can't take
the enquiry. CI exports the Android bundle and fails if `SMS_API_URL`, `SMS_API_KEY`,
`SMS_SENDER_ID` or any other server-only name is in it (`npm run check:bundle`).

### Owner / broker accounts and Post Property (4 Dec 2026 — LIVE in staging and production)

User decision, 4 Dec 2026: the app signs owners and brokers in and posts their listings for real,
through the same routes as the website's "Post a Property" (`BrokerLoginModal.jsx`,
`ModernPropertyListing.jsx`). Development stays on the mock. The write guard allows exactly
these URLs (`src/api/write-guard.ts`, `ownerAccounts`).

| Call                                                 | Body / answer                                                                                                                                       | App code                              |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| `POST https://mypropertyfact.in/api/broker/send-otp` | `{ phone }` → SMS, 4 digits (the website adds `X-Broker-Auth-Secret`)                                                                               | `src/api/auth/api.ts`                 |
| `POST …/api/broker/verify-otp` (new account)         | `{ phone, otp, fullName, email, userType: OWNER\|BROKER }` → the backend's login JSON, unchanged                                                    | same                                  |
| `POST …/api/broker/login-otp` (existing)             | `{ phone, otp }` → login JSON; 404 / `error: account_not_found` = no account                                                                        | same                                  |
| `GET users/me`                                       | `Authorization: Bearer` → profile (when the login answer has no user)                                                                               | same                                  |
| `POST user/property-listings`                        | multipart: `property` (application/json part) + `images[]`; `approvalStatus` DRAFT (save draft) or PENDING (submit)                                 | `src/api/listings/api.ts`             |
| `PUT user/property-listings/{id}`                    | same parts; images are **added** (saved ones can't be removed: website limitation)                                                                  | same                                  |
| `GET user/property-listings[/{id}]`, `DELETE …/{id}` | My listings, edit, delete                                                                                                                           | same                                  |
| `GET public/properties[/{id}]`                       | approved listings for buyers (`/properties` screens)                                                                                                | `src/api/endpoints/owner-listings.ts` |
| `GET user/dashboard-stats`                           | 11 numbers (total, live, pending, draft, rejected, enquiryCount, addedThisMonth, city/builder/amenity/propertyType counts); checked live 4 Dec 2026 | `src/api/portal/api.ts`               |
| `GET enquiry/get-user-leads`                         | a bare array of leads (the app keeps those with a `propertyId`, like the website)                                                                   | same                                  |
| `PUT enquiry/update-status/{id}`                     | `{ status }`: New, Contacted, Warm, Hot, Converted, Closed                                                                                          | same                                  |
| `GET users/me` / `PUT users/me`                      | profile (no persona field: the portal shows "Broker / Agent" by default); PUT `{ fullName, phone, location, bio, avatar, experience }`              | same                                  |

Token: read where the website reads it (`token` / `accessToken` / `access_token` / `jwt` /
`data.token` / `data.accessToken`); expiry from the JWT, else the website's 7 days. The backend's
refresh reads a cookie the app doesn't have: an expired token means "sign in again". No app
endpoint for profile edits (hidden) or account deletion (a request through `enquiry/post`).

Not built (no backend behind them on the website either): **RERA Compliance** (saves nothing:
`// TODO user/rera-credentials`), **Notifications** (leads re-labelled; "read" sets the lead to
Contacted), **Help & Support** (static demo articles, dead buttons; the app's Contact page is real).

Found while building (for the client / backend):

- **Public detail exposes the lister's contacts**: `public/properties/{id}` returns `contactPhone`,
  `contactEmail`, `userEmail`, `userPhone`. The app never shows them (buyers enquire through MPF).
- **Approval can be skipped by any client**: create / update accept `approvalStatus: "APPROVED"`
  (website doc §11). The app only sends DRAFT / PENDING; the backend should enforce it.
- **No backend photo checks**: type, size and ratio are only checked by clients.
- **Website bugs the app avoids**: a Residential Plot can't be submitted on the website (bedrooms
  required but hidden); its video-link check rejects ordinary links (`youtube.com/watch?v=…`).
- `builder/get-all-builders` is **18 MB**: the app never loads it (builder is free text).

## Images

- Pattern: `{IMAGE_URL}{folder}/{…}/{filename}` where `IMAGE_URL = https://apis.mypropertyfact.in/api/v1/get/images/`
  - Projects: `properties/{projectSlug}/{filename}` (thumbnail, banner, logo, gallery, desktop/mobile images, locationMap)
  - Builders: `builders/{builderSlug}/{builderLogo}` · Blog: `blog/{blogImage}` · Owner listings: `property-listings/{listingId}/{filename}`
  - Icons: `amenity/{file}`, `nearby-benefit/{file}` (the older `{API}fetch-image/amenity/…` paths also work)
  - City monuments: `cities/{monumentImage}`
  - All of the above verified 200 on 2026-10-10. Built by `src/api/images.ts`.
- Filenames may already be absolute URLs or start with `/` (website-local static file) — use them as-is.
- PNG files are served with `Content-Type: image/jpeg`. Harmless: expo-image detects the real format.
- **No resizing**: `?w=300` is ignored; a card thumbnail is ~72 KB. The website relies on Next.js image
  optimisation, which the app doesn't have. The helper accepts a `width` but does not send it until the
  API can resize (adding it now would only split the cache across identical files).
- **No caching headers**: `Cache-Control: no-cache, no-store, max-age=0`. This defeats CDN and browser
  caching, but **not the app's image cache**:
  - expo-image is configured with `cachePolicy="memory-disk"` (`IMAGE_CACHE_POLICY` in `src/api/images.ts`).
  - Checked in expo-image 57 native source: on Android, `memory-disk` keeps Glide's default disk
    strategy, whose cache is keyed by URL and ignores HTTP `Cache-Control`; on iOS it maps to
    SDWebImage `SDImageCacheType.all`, also keyed by URL and independent of HTTP headers.
  - So each image is downloaded once per device and then served from memory/disk.
  - **Confirmed on device (11 Oct 2026)**: Pixel 8 emulator, Android 16 (API 36), EAS development build,
    `/dev/components` with 4 production images. expo-image's `onLoad` reported:
    - first view: `cacheType: none` × 4 (downloaded);
    - switching design directions in the same session: `memory` × 14, `disk` × 6, no downloads;
    - after force-stopping the app (memory cleared) and relaunching: `disk` × 4, no downloads.

    So the API's `no-store` header does not stop the app caching images. iOS (SDWebImage) is expected to
    behave the same; confirm when the iPhone development build exists.
- Website overrides 15 card thumbnails with local files (`lib/projectImageUrl.js` → `CARD_THUMBNAIL_OVERRIDES`).
  The app won't have those files — the API thumbnails will show instead.

## HTML content (survey, Sprint 2, 12 Oct 2026)

GET-only sample: 107 project details (`amenityDesc`, `floorPlanDesc`, `locationDesc`,
`projectWalkthroughDescription`, 431 FAQ questions/answers, `builder.builderDescription`), 12 `city/get`
descriptions, 30 blog posts. Rich-text editor output (Word/Google-Docs paste), well formed.

| Tags                                                           | Where                | Count |
| -------------------------------------------------------------- | -------------------- | ----- |
| `p`, `span`, `strong`, `a`, `br`                               | projects, city, blog | 9,331 |
| `em`, `div`                                                    | city, blog           | 37    |
| `h1`, `h2`, `h3`, `h4`                                         | city, blog           | 902   |
| `ul`, `ol`, `li`                                               | city, blog           | 713   |
| `table`, `thead`, `tbody`, `tr`, `th`, `td`, `col`, `colgroup` | city, blog           | 2,272 |
| Entities `&nbsp;` `&amp;` `&quot;`                             | all                  | 772   |

**Project content uses only `p span strong a br`.** Tables appear in 64 city/blog fields.

Attributes: `style` on almost everything (font-family/size, colour, background, line-height, margins —
pasted formatting; the app ignores all of it), `class`, `dir`, `align`, `valign`, `data-*`, `aria-level`,
`role`, `id`; `a[href]` (334, mostly `https://mypropertyfact.in/…` listing/city links), `a[target]`,
`a[rel]`; `ul[type]`; table `border/cellspacing/cellpadding/width`. No `img`, `iframe`, `script`, `video`.

App handling (`src/components/ui/RichText`): tags map to design-system text; inline styles and unknown
tags are dropped (children kept as text); mypropertyfact.in links go through the deep-link map, others open
the browser; tables render as a horizontally scrollable grid.

## Business rules the website applies in its own code (app must replicate)

1. **Hidden builder/projects**: builder `ashiana-housing` (name "Ashiana…") and every project slug starting
   `ashiana-` are hidden everywhere (`app/_global_components/hiddenBuilderUtils.js`). The paged listing
   already excludes them; **`city/get`, `builder/get`, `project-types/get`, `builder/get-all` and
   `projects/get/{slug}` do not** — filter client-side.
2. **City aliases**: only `gurgaon` → `gurugram` and `dwarka` → `delhi` are merged
   (`app/_global_components/cityAliasUtils.js`); both legacy slugs are hidden from city lists.
   Goa / North Goa / South Goa and Noida Extension / Greater Noida are **separate** cities on the website.
   The API merges Gurgaon itself but not Delhi (`city=delhi` → 0 projects).
   _(Corrected 10 Oct: an earlier version of this doc wrongly listed noida-extension/greater-noida as merged.)_
3. **Price**: `projectPrice` is crores as a string; values `< 1` display in lakhs (₹ 65 L); non-numeric →
   "Price on Request".
4. **Budget buckets**: Under 50 L · Up to 1 Cr · 1–3 Cr · 3–5 Cr · Above 5 Cr (`projectFilterUtils.js`).
5. **Top picks** on Home: pinned project slugs, else a rotating builder pick every 4 days
   (`masterFunction.jsx` → `fetchTopPicksProjects`). Hard-coded in the website.

Rules 1–4 are implemented, with tests, in **`src/api/domain/`** — the only place they live in the app.
Each file names the backend item below that would let us delete it. Data is displayed exactly as the
API sends it; suspicious values are not "corrected" in code.

## Parity with the website (Sprint 1, 12 Oct 2026)

`npm run parity` (`src/api/parity/listing.parity.ts`, GET only, run by hand) compares the app's
listing requests with the website's for the same filters, and the API's city filter with the
website's city pages.

**Listing — 12 / 12 match** (same total, same first 20 projects in the same order, although the
website pages by 10 and the app by 20):

| Case                              | Total (app = website) |
| --------------------------------- | --------------------- |
| All projects                      | 1614                  |
| Noida                             | 159                   |
| Gurugram (via a `gurgaon` link)   | 369                   |
| Noida + 3 BHK                     | 119                   |
| Noida + 1–3 Cr, price low → high  | 67                    |
| Noida commercial shops            | 17                    |
| Gurugram new launches             | 87                    |
| Above 5 Cr, price high → low      | 116                   |
| Search “ace”                      | 39                    |
| Greater Noida 2 BHK ready, newest | 57                    |
| 5+ BHK                            | 110                   |
| Plots                             | 78                    |

**Found and fixed during parity**: the API's `city` filter matches the city **name**, not the slug
(`Greater Noida` → 113, `greater-noida` → 0). The website sends `city.cityName`. The app was sending
slugs, so Greater Noida (113), Noida Extension (96), North Goa (26) and South Goa (9) showed 0
projects. `toListingQuery` now sends the name (`src/api/endpoints/projects.ts`, tested).

**City counts (API `city=` vs the website's city pages, all 31 cities) — 1 difference:**

| City  | API | Website | Why                                                                                                                                     |
| ----- | --- | ------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Delhi | 0   | 1       | The website merges Dwarka into Delhi in the browser; the API doesn't (backend #18). The app shows the API's 0 until the backend merges. |

**Other observations** (website and app behave the same; noted for the client):

- With a text search (`q`) applied, `quickFilterCounts` still count the whole city, not the search
  results, so the chip counts can exceed the result count.
- Several builders in `builder/get-all` have leading spaces in their names (" Aigin Group"); the app
  trims them for display.

### SEO listing pages (Sprint 2, 12 Oct 2026)

`npm run parity` (`src/api/parity/seo.parity.ts`) applies the website's in-browser rules to the full
project list and compares with the app's listing preset (`src/api/domain/seo-listing.ts`) for
18 pages covering every pattern the website serves. **15/18 identical** (same projects, same count).

| Page                              | App | Website | Cause                                                                                                                                                         |
| --------------------------------- | --- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `commercial-property-in-noida`    | 21  | 23      | Website also counts projects typed **Residential** whose configuration lists plots/shops (Ace Acreville, Urbtech Trade Centre). The API's `tab` has one type. |
| `commercial-property-in-gurugram` | 31  | 57      | Same rule: 26 Residential-typed projects with plot/shop configurations (mostly plotted developments, e.g. Aanandam Ora). Data question → client question 18.  |
| `offices-and-shop-in-noida`       | 21  | 22      | Urbtech Trade Centre is typed Residential but lists offices/shops. The app can't OR two configurations (backend #21).                                         |

**404 on the website → not found in the app** (mapping returns no page; website links open the
app's "This listing page doesn't exist" screen, never a listing or a project):

| URL pattern                                              | Why the website 404s                                                                                      |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `{n}-bhk-flats-in-{city}`                                | "flats" isn't a compound category (`LISTING_URL_CATEGORY_SEGMENTS`)                                       |
| `{n}-bhk-commercial-in-`, `{n}-bhk-offices-and-shop-in-` | Served only if a commercial project in the city lists that BHK — none does (checked by the parity script) |
| `{n}-sq.ft-in-`, free-text configurations (penthouse…)   | The website serves these from project data; the app has no API filter, so not found (a known gap)         |

Titles are written "Flats in Noida" / "3 BHK New Projects in Noida"; the website's are "Flats In
Noida" / "3 Bhk New Projects In Noida" (`titleFromSlug`). `listing-page-contents` is empty for every
SEO slug checked; `listing-page-faqs` has FAQs only for `apartments-in-noida` (10).

### Blog (Sprint 4, 12 Oct 2026)

`npm run parity` (`src/api/parity/blog.parity.ts`): the app's list (pages of 10) and the website's
(pages of 3) are the **same 246 posts in the same order** (first 30 compared), and the app's search
source has all 246 summaries.

**Known difference: "Latest Property" on a post.** The website picks it from its full `projects`
list (1,470 Residential rows; index = 10-day period mod count). The app must not download that list
(1.16 MB), so it asks the paged listing for the row at the same index (`tab=residential`, 1,465
rows, different order). On 12 Oct 2026: website `habitech-panchtatva`, app `hero-homes`. Both are
valid residential projects that rotate every 10 days; they match only if the backend exposes the
website's pick (#27).

### Project-detail lists and builder pages (Sprint 3, 12 Oct 2026)

`npm run parity` (`src/api/parity/detail.parity.ts`) compares the website's rules on its full project
list with the app's rules on the city's own list (`city/get`), for 6 projects in Noida, Greater Noida
and Gurugram: **similar projects 6/6 identical and price-range projects 6/6 identical, same order**.
Builder pages use the same `builder/get` list as the website: **4/4 builders identical** (14, 26, 27
and 48 projects). Projects without a city show neither list in the app (the website's exact match
would pair them with the 42 projects that have no city).

## Fallbacks until the backend catches up (later sprints — not built yet)

| Feature              | Sprint | Fallback                                                                                                                                                | Real version needs       |
| -------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| Project location map | 3      | Show the `locationMap` image, plus "Open in Google Maps / Apple Maps" using an **address search** (project name + locality + city)                      | #12 coordinates          |
| Download Brochure    | 3      | Lead-gated like the website: the button opens the enquiry form; no file download                                                                        | #10 brochure files       |
| Enquiry submit       | 3      | Built behind a `LeadService` interface. **Mock implementation in development** (never posts to production); real implementation plugs in when #3 exists | #3 OTP-verified enquiry  |
| Login / OTP          | 4      | Built behind an `AuthService` interface with a **mock in development** (fixed test OTP); real implementation when #2 exists                             | #2 mobile OTP auth       |
| City picker          | 1      | Static list in `src/api/domain/static-cities.ts`, generated from `city/all` on 10 Oct                                                                   | #1 light cities endpoint |
| Delhi listings       | 2      | `city=delhi` returns 0; the Delhi page shows whatever the API returns (currently empty) until the backend merges `dwarka`                               | #18 alias merge          |
| Image sizes          | —      | Full-size files, cached on device                                                                                                                       | #9 resizing              |

---

## Missing for the app (backend work)

| #   | Need                                                                                                                                                                           | Why                                                                                                                                                                                                                                |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Slim cities endpoint** (`id, cityName, slugURL, stateName, monumentImage, projectCount`)                                                                                     | `city/all` is 1.4 MB because of descriptions.                                                                                                                                                                                      |
| 2   | **Mobile OTP auth** — `POST auth/mobile/send-otp`, `POST auth/mobile/verify-otp` → access + refresh JWT; `POST auth/refresh`; `POST auth/logout`                               | Current login needs a website-server secret. Rate-limited per phone and IP.                                                                                                                                                        |
| 3   | **OTP-verified lead submission** — backend issues and checks the lead OTP (or accepts a signed token from #2). Expected app contract: `src/api/leads/api.ts`                   | Today OTP is only checked by the website server; `enquiry/post` trusts the caller.                                                                                                                                                 |
| 4   | **Bearer-token support on `user/property-listings`** (+ image upload limits documented)                                                                                        | Website uses cookies; app will send `Authorization: Bearer`.                                                                                                                                                                       |
| 5   | **Saved/shortlisted projects** — `GET/POST/DELETE user/saved-projects`                                                                                                         | New app feature.                                                                                                                                                                                                                   |
| 6   | **Saved searches + alerts**                                                                                                                                                    | New app feature.                                                                                                                                                                                                                   |
| 7   | **Device token registration** — `POST user/devices` `{ token, platform }` / `DELETE`                                                                                           | Push notifications.                                                                                                                                                                                                                |
| 8   | **Account deletion** — `DELETE users/me`                                                                                                                                       | Apple and Google requirement for any app with sign-up.                                                                                                                                                                             |
| 9   | **Image resizing** (e.g. `?w=` / thumbnails) and long `Cache-Control` on images                                                                                                | Data cost and speed on mid-range Android.                                                                                                                                                                                          |
| 10  | **Brochure file URL** on project detail                                                                                                                                        | No brochure field exists — the site's "Download Brochure" only opens a lead form.                                                                                                                                                  |
| 11  | **Project status name** in `projects/get/{slug}` (only `projectStatusId` today)                                                                                                | Needed for the badge; can map via `project-status` meanwhile.                                                                                                                                                                      |
| 12  | **Coordinates** (`lat`, `lng`) on project detail                                                                                                                               | Only a map _image_ exists; native map needs coordinates.                                                                                                                                                                           |
| 13  | **Proper 404** for unknown slugs (currently 400)                                                                                                                               | Clean "not found" handling.                                                                                                                                                                                                        |
| 14  | **Pagination on `public/properties`**                                                                                                                                          | Returns everything.                                                                                                                                                                                                                |
| 15  | **App config endpoint** (`minVersion`, `latestVersion`, feature flags, top-pick slugs)                                                                                         | Force-update prompt; move hard-coded website rules to the server.                                                                                                                                                                  |
| 16  | **OpenAPI spec** for the backend                                                                                                                                               | Generate/validate the typed client.                                                                                                                                                                                                |
| 17  | **`hidden` flag** on builders/projects, filtered by every endpoint                                                                                                             | Ashiana hiding is hard-coded in website and app (`src/api/domain/hidden.ts`).                                                                                                                                                      |
| 18  | **Merge city aliases server-side** (`city=delhi` should include `dwarka` projects)                                                                                             | Delhi listing returns 0 today; Gurgaon/Gurugram is already merged.                                                                                                                                                                 |
| 19  | **Numeric price** (rupees) + explicit "price on request" flag                                                                                                                  | `projectPrice` is a crores string mixed with text (`src/api/domain/price.ts`).                                                                                                                                                     |
| 20  | **Search suggestions endpoint** — `GET search/suggest?q=` returning grouped matches: projects, builders, localities (with city), cities                                        | `suggest=true` returns projects only. The website groups suggestions in the browser from the full 1.16 MB project list; the app builds builders/cities on the device and only gets localities from matching projects (incomplete). |
| 21  | **Multi-value filters** on `get-projects-in-parts` (e.g. `bhkType=2 BHK,3 BHK`, several statuses)                                                                              | Verified 12 Oct: only the first value is used (`2 BHK,3 BHK` → 75 = 2 BHK only; two statuses → 0). Filters are single-select per group, like the website, until this exists.                                                       |
| 22  | **`locality` filter** on `get-projects-in-parts`                                                                                                                               | City pages filter localities on the device from `city/get`'s full project list (`q` is fuzzy — "Sector 15" matches 150–153 — and pages cap at 24).                                                                                 |
| 23  | **Clean city descriptions** (no repeated "About {city}" / guide-title headings)                                                                                                | The website and app both strip them in code (`domain/city-content.ts`).                                                                                                                                                            |
| 24  | **API response times**: `get-projects-in-parts` 1.3–3.7 s and `projects/get` 0.6–1.3 s from India (12 Oct 2026)                                                                | Dominates listing and project-detail load time (docs/performance.md). Server-side caching and gzip would help most.                                                                                                                |
| 25  | **`builderLogo` on `builder/get-all`** and a **`builder` filter on `get-projects-in-parts`**                                                                                   | The directory uses a build-time logo map (`scripts/generate-builder-logos.mjs`, 78 of 607 builders have a logo); builder pages filter `builder/get`'s project list on the device.                                                  |
| 26  | **Blog search**: make `search` filter on `blog/get` (title, description)                                                                                                       | Today it returns everything; the app searches a 154 KB summary list on the device                                                                                                                                                  |
| 27  | **Latest property endpoint** (the blog sidebar's rotating project)                                                                                                             | The website computes it from the full project list; the app's pick differs                                                                                                                                                         |
| 28  | **Post Property for app users**: `POST/GET user/property-listings` accepting `Authorization: Bearer` (today: website cookie session only). Contract: `src/api/listings/api.ts` | Post Property is built on a mock service; nothing can be submitted for real                                                                                                                                                        |
| 29  | **Saved projects merge/replace** endpoints (see #5). Contract: `src/api/saved/api.ts`                                                                                          | Saved sync runs on the mock account                                                                                                                                                                                                |
| 30  | **City ids** on a light cities endpoint (see #1)                                                                                                                               | The listing body's `cityId` is sent as null: the app's static city list has no ids                                                                                                                                                 |
| 31  | **SECURITY: `GET career` is public and returns job applicants' personal data** (name, email, phone, CV file name). Require admin authentication                                | Found 13 Oct 2026 while looking for job openings. The app does not call it. Fix on the backend now, independent of the app                                                                                                         |
| 32  | **Push token registration**: `POST/DELETE` a device token (with the user id when signed in; removed on logout and account deletion). Contract: `src/api/push/api.ts`           | Push is built on a mock registration                                                                                                                                                                                               |
| 33  | **Info page content from the CMS** (About, Careers and its openings, Contact, Privacy)                                                                                         | The website keeps this text in its code; the app carries a generated copy (`scripts/generate-info-content.mjs`)                                                                                                                    |

**Priority for the backend team** (blocks app sprints): #3 OTP-verified enquiry (Sprint 3) and the
security gap it closes on the live website · #2 mobile OTP login (Sprint 4) · #1 light cities ·
#9 image resizing + caching · #12 coordinates, #10 brochures, #11 status name.

## Questions for the client

1. **OTP security**: the backend `enquiry/post` accepts leads without OTP proof, and the unused
   `app/auth/send-otp` code expects the OTP back in the response ("Development only"). Is that
   endpoint still live in production, and does it return the OTP? If yes, it's a security issue.
2. **Who owns the backend** and can schedule items 1–19 above? Is there a staging API?
   (`.env.example` points to `localhost:8005` for development.)
3. **Price data**: some prices look like lakhs entered as crores — e.g. _KLJ Platinum Heights_ ₹60 Cr for
   2 BHK 930 sq ft, _MGH Mulberry County_ ₹50.4 Cr for 2 BHK 1050 sq ft. 11 projects are ≥ ₹20 Cr. Please
   review before launch.
4. **42 projects have no city** (`cityName`/`citySlug` null) — they won't appear in any city page or filter.
5. **13 projects have no thumbnail.**
6. **Duplicate cities**: the website merges `gurgaon` → `gurugram` and `dwarka` → `delhi`, but keeps
   `goa`, `north-goa` and `south-goa` separate, and `noida-extension` separate from `greater-noida`.
   Should the app keep the same split? And Delhi currently has **0** projects under `delhi` (its one
   project is filed under `dwarka`) — can the data be moved?
7. **Status "Completed" vs "Ready To Move"** (57 vs 708) — show as one badge or two?
8. **Brochures**: is there a real PDF per project, or is "Download Brochure" always a lead form?
9. **Floor plans**: the site shows "Floor Plans & Price" but the API has no price or plan image per BHK.
   The app shows a card with BHK, sq ft / sq m and "Price on request" + **Get price** (opens Enquire
   with the plan; event `floorplan_price_request`), and shows `floorPlanImage` / `price` automatically
   once the API sends them (0 of 35 plans had either on 12 Oct 2026).
   Is that data stored anywhere?
10. **Post Property** sits in the broker/owner portal. Should every app user be able to post, or only
    registered brokers/owners? Is moderation the existing `approvalStatus: PENDING` flow?
11. **Lead routing**: should app leads carry `enquiryFrom: "app"` / a `source` field so the CRM can tell
    them apart?
12. **Hidden builders** (Ashiana): permanent? It would be cleaner as a backend flag.
13. **Call button on project pages.** The website's builder-project page (`(projects)/[slug]`,
    `propertypageV3.js`) has **no Call button**: its mobile bar is "Expert Advice" (lead form + OTP, then
    WhatsApp to 918920024793 with "Hi, I'm interested in {name} … Project link: {url}") and "Enquire Now".
    `ivrNo` is only used on the user-posted property page (`detail/[project-slug]`: `contactPhone`, else
    `ivrNo`). In the API every sampled project (24/24) has `ivrNo = 8920024793`, the sales number. The app
    calls `ivrNo`, falling back to +91 8920024793 — same number today. Should projects ever get their own
    IVR numbers, and should the app keep a Call button the website doesn't have? The website captures a
    **verified (OTP) lead before opening WhatsApp**; should the app do the same, or allow direct
    Call/WhatsApp? The app supports both (`PROJECT_ACTIONS.mode` in `src/config/contact.ts`: `"direct"` =
    Call · WhatsApp · Enquire, the default for now; `"website"` = Expert Advice · Enquire).
14. Listing SEO content (`listing-page-contents`) is empty for `flats-in-noida` — is it filled for any pages?
15. **`ONYX_GTAG_KEY`** is in the website `.env` but not referenced in the website code. What is it, and
    does the app need an equivalent?
16. **`NEXT_PUBLIC_ELDECO_API_KEY`**: the `NEXT_PUBLIC_` prefix means the website ships this key to every
    visitor's browser. Is it meant to be public? If not, it should move server-side and be rotated.
17. `NEXTAUTH_SECRET`, `LOGIN_PROXY_URL` and `GOOGLE_CLIENT_SECRET` are in the website `.env` but not used by
    the current website code — can they be removed (fewer secrets to protect)?
18. **Property type vs configuration**: 26 Gurugram projects (and 2 in Noida) are typed **Residential**
    but their configuration lists plots, shops or offices — e.g. Aanandam Ora, Urbtech Trade Centre.
    The website's commercial SEO pages include them, the app's (API) commercial filter doesn't.
    Should these projects be re-typed, or is "Residential plot" intended?
19. **Lead purpose field**: the app offers the website's four purposes (site visit, brochure, speak to a
    representative, quotation) and, as the API has no field for them, sends them at the start of the
    message ("Purpose: Book a Site Visit. Floor plan: 3 BHK. …"). Can `enquiry` get a `purpose` (and
    `floorPlan`) field so the CRM can filter on them?
20. **Consent text (legal review)**: the website's lead forms have no consent line. The app asks for a
    required tick: "I agree to be contacted by My Property Fact about this enquiry by call, SMS or
    WhatsApp, and to the Privacy Policy." Please confirm the wording for the DPDP Act, and whether the
    website should show the same.
21. **Lead metadata**: the website attaches IP address, GPS location, device details and the visitor's
    page journey to every lead (`metadataJson`). The app sends only `source: app`, platform, app version,
    page and project link — no location, IP or browsing history without separate consent. Is that
    enough for the CRM / attribution?
22. **Email on lead forms**: the website requires an email; the app does too for parity
    (`LEADS.emailRequired`). On mobile an optional email usually converts better — make it optional?
23. **Terms of use**: the website has a Privacy Policy page but no terms page, so the app's login
    consent names only the Privacy Policy. Should a terms page be added (stores expect one for
    apps with accounts)?
24. **Delete account, what is kept**: the app says enquiries already sent to the sales team stay
    with them and can be removed on request. Please confirm the wording with legal, and the
    contact channel for those requests.
25. **Who may post a property** (see 10): the app lets any signed-in user post, for sale only (the
    website's form has "Rent" switched off). Listings are submitted with `approvalStatus: PENDING`.
    Please confirm both.
26. **Photo limit**: the website has none. The app allows 1 to 15 photos, resized on the phone to
    1920 px (JPEG), and keeps the website's rule against square images. OK?
27. **Website form bug?** For a Residential **Plot** the website hides the bedrooms and bathrooms
    fields but still requires them, so a plot cannot pass step 3 there. The app does not require
    hidden fields. Please check the website.
28. **My enquiries** lists what was sent from this phone only (no server history exists for app
    users). Should the backend provide an enquiry history per account?
29. **Careers address**: "Apply by email" sends to `social@mypropertyfact.com` as a placeholder
    (`CAREERS_EMAIL` in `src/config/contact.ts`). What is the real careers/HR address?
30. **Firebase project**: please create a Firebase project on the company Google account, ideally
    linked to the website's GA4 property `G-QCFJENDW3M` (app streams in the same property). It is
    needed for push (FCM) and for analytics. `google-services.json` then goes into EAS as a file
    environment variable; it is never committed.
31. **Compare projects**: (a) do you want a compare feature in the app and on the website? It was
    dropped from Sprint 5 because the website has none. (b) The website's Home FAQ says "MyPropertyFact
    lets you compare real estate projects side by side", but no such feature exists.
32. **Privacy policy and the app (legal)**: the policy is copied from the website as it is. For the
    Play Store data-safety form it must also say what the app collects: push token, device
    information, photos chosen for Post Property, and usage analytics.
33. **Disclaimer page**: the website has none, so the app has none.
34. **Locate Score service** (3 Dec 2026): (a) may the app use `location-intelligence1.onrender.com`
    like the website does, and is it covered for the extra load (each report is computed on
    request)? (b) It runs on Render and sleeps when idle; the first request after a pause took 28 s.
    A paid plan or a keep-warm ping would fix that. (c) The reports read as templates (the same
    sentences with the locality name filled in), and the Noida / Sector 150 report gives state
    "Unknown" and no nearby landmarks. Is that expected? (d) The website's `.env.local` has a
    cut-off value for this URL (`https://location-`); the live site works, so the deployed setting
    is fine.

## Brand (for design work)

|                 | Value                                                                                                                                                                                    | Source                                     |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Primary green   | `#0D5834` (deep forest)                                                                                                                                                                  | `globals.css`, most-used colour (305 uses) |
| Gold accent     | `#C9A24D` (`--btn-normal-color`), `#CDA958`, `#CFAB5A`                                                                                                                                   | Buttons, highlights                        |
| Secondary green | `#68AC78` (`--bg-color`), `#148A3D`                                                                                                                                                      | Backgrounds, success                       |
| Dark green      | `#0C2E23`, `#005032`                                                                                                                                                                     | Footers, headers                           |
| Neutrals        | Tailwind grays `#111827` … `#F3F4F6`                                                                                                                                                     | Text, borders                              |
| Body font       | **Inter** 400/500/600/700                                                                                                                                                                | `src/app/layout.js`                        |
| Accent font     | **Damion** (script)                                                                                                                                                                      | Decorative headings                        |
| Logo            | `public/logo.webp` — gold + green houses, white wordmark (for dark backgrounds); `public/logo_flag_color.png` — saffron/white/green tricolour houses, black wordmark (light backgrounds) |                                            |
| Tone            | "Verified properties", trust, transparency ("Fact"), Delhi NCR focus                                                                                                                     | Home page title/description                |
