# Release v1.0 ("browse + enquire")

Scope chosen 14 Oct 2026 (option B): everything that reads the live API, plus real enquiries.
Accounts, Post Property and push stay out of production until the backend supports them
(`src/config/features.ts`); development and staging keep them for testing.

## Status

| Item                                                                | State                                                                                  |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Scope switches (production hides accounts, Post Property, push)     | Done (`7c8f9b4`)                                                                       |
| Real enquiries (website OTP → `enquiry/post`)                       | **ON** in staging and production (approved 1 Dec 2026); test lead on staging pending   |
| Unused Android permissions removed from production                  | Done (`e49ca37`)                                                                       |
| Action bar and large-text fixes (WhatsApp button, RERA, Home title) | Done (`5d7880e`, `ce77f14`)                                                            |
| Website OTP waits for the slow SMS answer                           | Done (`70e65d4`); not yet in a staging build                                           |
| Accessibility pass (labels, 48 dp targets, 2× text, contrast tests) | Done — see below; TalkBack by ear on a real phone in release QA                        |
| Release-build performance check (fresh emulator)                    | Done: 1.29 % janky vs 6.85 % system baseline (`docs/performance.md`); real phone in QA |
| Store screenshots                                                   | Draft done: `store/screenshots/phone/` (store-preview build `9a6a01cd`), for review    |
| Production build (AAB) and internal testing track                   | To do — needs the accounts below                                                       |

## Accessibility pass (14 Oct 2026)

Every v1.0 screen (Home, Search, listing, project, enquiry, calculator, Saved, More, Settings,
blog, builders, city, contact) was dumped on the emulator and every tappable element checked for
a spoken label and a 48 dp target. Fixed: text fields now fill their 48 dp box; the city picker,
"Clear" and the builder link have 48 dp tap areas; the Privacy Policy link moved out of the
consent checkbox (TalkBack can't open a link inside a checkbox label). Chips reach 48 dp through
their tap slop; settings switches are labelled by their rows. Large text (2×, 360 dp) was checked
with the action bar fixes. Colour pairs are covered by the WCAG AA tests. Left for release QA:
listening through each screen with TalkBack on a real phone.

## Needed from the client (blocks submission)

1. **Google Play Console** account (and Apple Developer, if iOS ships with v1.0), with access
   for the release manager.
2. **Expo project on the team account** (it is on a personal account today: `owner` in
   `app.config.ts`).
3. ~~Approval for real leads~~ (given 1 Dec 2026). Still needed: a sales-team contact who
   confirms the first test lead.
4. **Privacy policy URL** that covers the app (client questions 24 and 28): what the enquiry
   form collects, who receives it, how to ask for deletion. The website's policy is shown in
   the app today.
5. **Crash reporting**: create the Sentry project (DSN as an EAS variable) — or ship without and
   rely on Play's Android vitals.
6. **Website team**: host `/.well-known/assetlinks.json` on both `mypropertyfact.in` and
   `www.mypropertyfact.in` without redirect (`docs/deep-links.md`), with the production signing
   certificate fingerprint from Play.
7. **Store contact details**: support email and phone shown on the listing.

## Play listing draft

**App name** (30): `My Property Fact`

**Short description** (80):
`New projects across Delhi NCR and India: prices, floor plans, RERA and expert help.`

**Full description**:

> My Property Fact helps you find and compare new residential and commercial projects across
> India, with the strongest coverage in Delhi NCR (Noida, Greater Noida, Gurugram, Delhi,
> Ghaziabad and more).
>
> • Search by project, builder, locality or city, and filter by budget, BHK, property type and
> status (new launch, under construction, ready to move).
> • Project pages with photos, prices, floor plans, amenities, location highlights, FAQs and the
> RERA registration number.
> • Builder pages and a directory of developers.
> • City and locality pages to explore what is being built where.
> • Save projects on your phone to compare later.
> • Talk to a property expert: call, WhatsApp, or send an enquiry verified with a one-time code.
> • EMI and home-loan eligibility calculators.
> • Articles and market news.
>
> My Property Fact is a buyer-first real-estate platform. Prices and project details come from
> mypropertyfact.in.

**Category**: House & Home · **Tags**: real estate, property, new projects

## Data safety form draft (Play)

To confirm with the client and their privacy policy before submitting.

| Data                     | Collected? | Shared? | Why                                        | Notes                                                 |
| ------------------------ | ---------- | ------- | ------------------------------------------ | ----------------------------------------------------- |
| Name, email, phone       | Yes        | No      | App functionality (enquiry to the company) | Only when the user sends an enquiry. Required for it  |
| Phone (for the code)     | Yes        | No      | Account-free verification of the enquiry   | Sent to the company's website to text a one-time code |
| Saved projects, settings | No         | No      | —                                          | Stay on the device                                    |
| App activity / analytics | No         | No      | —                                          | Analytics are debug-only in v1.0 (no provider)        |
| Crash logs               | If Sentry  | No      | App stability                              | Only if the client sets up Sentry (item 5 above)      |
| Location, photos, audio  | No         | No      | —                                          | Permissions removed from the production build         |

Encrypted in transit: yes (HTTPS). Deletion: by request to the company (contact page) — the
privacy policy must say how.

## Screenshots plan

Phone, portrait, light mode, 1080 × 2400, from a production-scope build with real data:
Home · Search results with filters · Project detail (hero) · Project detail (floor plans and
amenities) · Enquiry form · Calculator. Tablet screenshots only if tablets are targeted.
