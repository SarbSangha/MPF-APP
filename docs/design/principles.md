# Design principles

The rules every screen of the My Property Fact app follows. Visual tokens (colour, type, spacing)
live in `src/theme/` and are documented in `docs/design/system.md` once a direction is chosen.

## Who we design for

**Home buyers and investors in India**, looking at new residential and commercial projects, mostly in
Delhi NCR (Noida, Greater Noida, Gurugram, Ghaziabad, Faridabad) and 30 other cities.

| What we know                                                                                                      | What it means for design                                                                                                  |
| ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Most use **mid-range Android phones** (≈ ₹12–25k), often 360–393 dp wide, sometimes with the system font enlarged | Design at 360 dp first. Layouts must survive 200 % font scale. Keep animation light.                                      |
| **Networks vary**: 4G that drops to 3G, in lifts, basements and on the move                                       | Show cached content first, skeletons while loading, never a blank screen. Forms keep what was typed when a request fails. |
| A home is the **biggest purchase of their life**; many distrust listings                                          | Trust signals (RERA number, builder, status, real photos) are always visible.                                             |
| Prices are read in **lakhs and crores**                                                                           | Always ₹ L / ₹ Cr, never "₹ 18,800,000". "Price on Request" is shown, never a blank.                                      |
| People decide with family and prefer **calling or WhatsApp** to filling forms                                     | Call, WhatsApp and Share are one tap away on every project.                                                               |
| Mostly **English**, many more comfortable in **Hindi**                                                            | Short, plain sentences, no jargon. Strings are ready for Hindi (longer text must still fit).                              |
| Many arrive from **Google or a WhatsApp link** to one project                                                     | Deep links open the exact screen, and Back still leads somewhere sensible (Home).                                         |

## Five principles

### 1. Trust is visible

Every project shows its RERA number (or "RERA: not available"), the builder, the construction status
and real photos. Badges use the same shape and wording everywhere. We never invent data, hide a field
the API gave us, or "correct" a price — what the API says is what the user sees.

### 2. Price and facts first

A project card answers five questions at a glance, in this order: **what** (name), **where** (locality,
city), **how much** (price), **what size** (BHK / configuration) and **when** (status). Everything else is
secondary. Numbers use tabular figures so lists line up.

### 3. Enquiry is one tap away

On every project the actions **Call · WhatsApp · Enquire** sit in a sticky bar at the bottom. Forms ask
for the minimum (name, phone; email optional), use the phone keypad with a fixed +91, prefill from the
profile, and confirm success clearly. A failed submission never loses what the user typed.

### 4. Thumb-first

Primary navigation is a bottom tab bar. Filters, sort and pickers open as bottom sheets. The main
action of a screen sits in the lower third. Touch targets are at least 44 pt / 48 dp, with 8 dp between
neighbouring targets.

### 5. Fast on an ordinary phone

Screens render from cache first and update quietly. Lists use FlashList and fixed-size images, so
scrolling stays at 60 fps on a mid-range Android. Skeletons match the final layout so nothing jumps.
Images keep their aspect ratio and show a brand-tinted placeholder until they load.

## Patterns we follow

These are common, proven patterns across leading Indian property apps and portals:

- **Listing card** (the website's card, Dec 2026): full-bleed photo with status badge, save (heart)
  button and a locality pill; name and "By builder" beside the price ("Onwards" under an amount);
  a hairline, then two facts (configuration summary from `domain/card-facts`, property type);
  "View details" with an arrow. The whole card is one touch target; the arrow is decorative.
- **Filters**: a row of quick-filter chips above results (Ready to Move, New Launch, Under
  Construction); full filters in a bottom sheet with a live "Show N projects" button; active filters as
  removable chips; Sort in its own sheet.
- **Project detail**: full-width gallery, then price + RERA + key facts, then sticky section tabs
  (Overview, Floor plans, Amenities, Location, Builder, FAQs), and the sticky action bar.
- **Search**: one search field for project, builder, locality or city, with recent searches and
  live suggestions grouped by type.
- **City**: chosen once, remembered, changeable from the Home header.

## UX rules for every screen

### States

Every screen and every list designs four states before shipping:

| State   | Rule                                                                                                                                                                                        |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loading | Skeleton in the shape of the final content. No full-screen spinners after the first launch.                                                                                                 |
| Empty   | Says why it's empty and offers the next step ("No projects match. Clear filters").                                                                                                          |
| Error   | Plain message from the error type (no connection / timeout / server / not found) and a **Try again** button. Cached content stays visible with an inline banner rather than being replaced. |
| Offline | Cached content with a small "You're offline — showing saved results" banner.                                                                                                                |

### Text and numbers

- Plain English, sentence case, no ALL CAPS paragraphs. Buttons say what happens ("Request a callback", not "Submit").
- Prices: `₹ 85 L`, `₹ 1.88 Cr`, `Price on Request` (from `formatPrice`). Areas: `1,342 sq ft` with Indian digit grouping.
- Never truncate a price or RERA number. Long names wrap to two lines, then ellipsis.
- Text supports system font scaling to at least 200 %; layouts reflow instead of clipping.

### Accessibility (WCAG 2.2 AA)

- Text contrast ≥ 4.5 : 1 (≥ 3 : 1 for large text and icons). Never rely on colour alone (badges have text).
- Every interactive element has an accessible label and role; images have descriptions or are hidden from screen readers if decorative.
- Prices are read as words ("1.88 crore rupees", from `formatPriceForA11y`).
- Focus order follows the visual order; the sticky action bar is reachable.
- Respect "Reduce motion": no parallax or auto-playing carousels when it's on.

### Layout

- 4 pt spacing grid; screen side margins 16 dp on phones.
- Edge-to-edge on Android, safe areas respected on both platforms.
- Tablets: content width capped (≈ 720 dp for reading, 2–3 column grids for lists); no stretched phone layouts.
- Light and dark mode both designed; images never invert.

### Navigation

- Bottom tabs: Home, Search, Saved, Post Property, Profile. Tabs keep their scroll position and state.
- A deep link opens the exact screen; Back goes to Home if there's no history.
- Destructive or irreversible actions (delete account, discard a draft) ask for confirmation.

### Forms

- Labels above fields (not placeholder-only), inline validation on blur, a summary on submit.
- Correct keyboard per field (phone, email, numeric); +91 fixed for Indian numbers.
- Keyboard never covers the focused field or the submit button.
- OTP: auto-read on Android where possible, resend timer, paste supported.

### Respect and privacy

- Ask for permissions (location, notifications, camera) only at the moment they're needed, with a reason.
- Never show a user's phone number back in full on shared screens; never send personal data to analytics.

## Brand

From the website (see `docs/api-inventory.md` → Brand):

- Primary deep green `#0D5834`, gold accent `#C9A24D`, secondary green `#68AC78`.
- Body type Inter; Damion (script) only for rare decorative accents, never for UI text.
- Two logos: gold-and-green with white wordmark (dark backgrounds) and India-tricolour houses with black
  wordmark (light backgrounds). The logo is never recoloured or stretched.
- Tone: trustworthy, factual ("Fact"), warm but not salesy. No exclamation marks in UI copy.

Three visual directions that keep these brand anchors are proposed in Sprint 0 step 7; the chosen one
becomes the tokens in `src/theme/`.
