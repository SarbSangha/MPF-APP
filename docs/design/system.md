# Design system

The visual language of the My Property Fact app. **Code is the source of truth**: tokens live in
`src/theme/`, components in `src/components/ui/`. The living style guide at `/dev/components`
(development builds) shows every component and state in light and dark.

Principles and UX rules: [principles.md](principles.md). How the direction was chosen:
[directions/README.md](directions/README.md).

## Direction

**B · Clarity** everywhere, with three borrowed pieces:

| From          | Piece                                          | Where                              |
| ------------- | ---------------------------------------------- | ---------------------------------- |
| A · Heritage  | Deep-green brand header `#0D5834`              | Every screen's top bar             |
| A · Heritage  | Gold call to action `#C9A24D`                  | **Only** the Enquire button        |
| C · Signature | Full-width photo hero, name + price on a scrim | **Only** the project-detail screen |

Everything else is Clarity: light canvas, white cards with a hairline border and no shadow, green
reserved for actions and selected states, soft tinted badges, sentence case.

## Rules

1. **Tokens only.** No hex values, font sizes, or spacing numbers in features — use `useTheme()`
   (`theme.colors`, `theme.spacing`, …) or a component prop. ESLint/review rejects inline values.
2. **Green means "you can act".** Primary buttons, selected chips, active tab, links. Never for
   decoration or large backgrounds (except the brand header).
3. **Gold means "enquire".** One gold button per screen at most. Gold text uses `accentText`.
4. **Text + colour, never colour alone.** Every badge has words; errors have an icon and text.
5. **Every pair passes WCAG AA.** `src/theme/__tests__/tokens.test.ts` fails the build otherwise.
   New colour pairs get a test.
6. **4 pt grid.** All spacing, sizes and radii are multiples of 4.
7. **Touch targets ≥ 48 dp.** Components already guarantee it; custom pressables use
   `theme.layout.minTouch`.

## Tokens

### Colour (`src/theme/colors.ts`)

| Token                               | Light                             | Dark                              | Use                                                                        |
| ----------------------------------- | --------------------------------- | --------------------------------- | -------------------------------------------------------------------------- |
| `background`                        | `#F5F6F6`                         | `#0B0F0E`                         | Screen canvas                                                              |
| `surface`                           | `#FFFFFF`                         | `#151A19`                         | Cards, sheets, inputs, tab bar                                             |
| `surfaceAlt`                        | `#EEF1F0`                         | `#1E2523`                         | Chips, image placeholders, read-only fields                                |
| `border` / `borderStrong`           | `#E3E6E8` / `#C3C9CE`             | `#2A3230` / `#3D4845`             | Card hairlines / input outlines                                            |
| `text` / `textMuted` / `textSubtle` | `#111827` / `#4B5563` / `#5F6670` | `#F3F4F6` / `#A3ABB5` / `#959DA7` | Primary / secondary / hints                                                |
| `primary` · `onPrimary`             | `#0D5834` · white                 | `#5DBA7D` · `#04140A`             | Main actions, selection, links                                             |
| `primarySoft` · `onPrimarySoft`     | `#E8F2EC` · `#0D5834`             | `#1D2E25` · `#A8DDB6`             | Secondary buttons, icon circles                                            |
| `accent` · `onAccent`               | `#C9A24D` · `#111827`             | `#D2AE5C` · `#17130A`             | Enquire only                                                               |
| `accentText`                        | `#7A5C14`                         | `#E0C27E`                         | Gold-family text on surfaces                                               |
| `header` · `onHeader`               | `#0D5834` · white                 | `#0B2E1F` · `#F3F4F6`             | Brand header                                                               |
| `danger` · `dangerSoft`             | `#B42318` · `#FEECEB`             | `#F97066` · `#3A1715`             | Errors, delete account                                                     |
| `badge.*`                           | tinted pairs                      | tinted pairs                      | RERA, New Launch, Under Construction, Ready to Move, Ultra Luxury, neutral |
| `photoScrim`                        | black 62 %                        | black 62 %                        | Over photos; white text passes AA even on a white photo                    |
| `onPhotoPrice`                      | `#F4D58A`                         | `#F4D58A`                         | Gold price on the hero scrim (large text)                                  |

### Typography (`src/theme/tokens.ts`) — Inter, bundled

| Variant                | Font                  | Size / line       | Use                                           |
| ---------------------- | --------------------- | ----------------- | --------------------------------------------- |
| `display`              | Bold                  | 28 / 36           | Rare, big moments                             |
| `title1`               | Bold                  | 22 / 28           | Project name on the hero                      |
| `title2`               | SemiBold              | 18 / 24           | Header titles, section headings, sheet titles |
| `title3`               | SemiBold              | 16 / 22           | Card titles, empty-state titles               |
| `body` / `bodyStrong`  | Regular / SemiBold    | 15 / 22           | Paragraphs, list rows                         |
| `label`                | Medium                | 13 / 18           | Form labels, badges, chips, meta lines        |
| `caption`              | Regular               | 12 / 16           | Hints, tab labels, timestamps                 |
| `button`               | SemiBold              | 15 / 20           | Buttons                                       |
| `price` / `priceLarge` | Bold, tabular figures | 18 / 24 · 24 / 32 | Prices                                        |

Text scales with the system font size up to 2× (`layout.maxFontScale`); layouts must reflow.
One font file per weight — never use `fontWeight` with Inter (Android won't synthesise it).

### Spacing, radius, elevation, motion

|             | Values                                                                                           |
| ----------- | ------------------------------------------------------------------------------------------------ |
| `spacing`   | xxs 2 · xs 4 · sm 8 · md 12 · lg 16 · xl 20 · xxl 24 · xxxl 32 · huge 48                         |
| `radius`    | sm 8 (badges) · md 12 (buttons, inputs, photos in cards) · lg 16 (cards) · xl 24 (sheets) · pill |
| `elevation` | `none` everywhere; `floating` only for toasts and floating buttons                               |
| `motion`    | fast 120 ms · base 200 ms · slow 320 ms; standard easing; respects Reduce motion                 |
| `layout`    | minTouch 48 · screenPadding 16 · maxContentWidth 720 (tablets) · hairline 1                      |

## Components (`src/components/ui`)

| Component                                  | Use it for                                                                                                                                                                                                   | Don't                                                                     |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| `Text`                                     | All text. `variant` + `color` tokens                                                                                                                                                                         | Use RN `Text` directly                                                    |
| `Icon`                                     | Ionicons via tokens; decorative unless `accessibilityLabel`                                                                                                                                                  | Use icons as the only label of a button without a label                   |
| `Button`                                   | `primary` main action · `accent` Enquire only · `secondary` Call/WhatsApp/secondary · `ghost` low-emphasis · `danger` destructive. `loading`, `disabled`, `icon`, `fullWidth`                                | Put two primary or two accent buttons side by side                        |
| `Card`                                     | Grouping on the canvas; pressable with `onPress`                                                                                                                                                             | Nest pressables inside a pressable card (screen readers can't reach them) |
| `Badge`, `ReraBadge`, `badgeKindForStatus` | Status and trust labels                                                                                                                                                                                      | Invent new colours; hide RERA when missing (it says "not available")      |
| `Chip`                                     | Display (BHK) · filter toggle (`onPress`, `selected`) · active filter (`onRemove`)                                                                                                                           | Use for actions — use Button                                              |
| `PriceTag`                                 | Every price; reads it in words                                                                                                                                                                               | Format prices by hand                                                     |
| `Image`                                    | Every remote image (cache policy, placeholder, fallback, alt text)                                                                                                                                           | Use expo-image directly                                                   |
| `ProjectCard`                              | Projects in lists                                                                                                                                                                                            | Change its layout per screen; extend via props                            |
| `ProjectHero`                              | Top of project detail only: photo carousel under the status bar, name and place on the scrim, photo counter, tap opens `GalleryViewer`                                                                       | Use on lists or other screens                                             |
| `Input`                                    | Text fields with label, helper, error, `+91` prefix; works with React Hook Form `Controller`                                                                                                                 | Placeholder-only labels                                                   |
| `Select`                                   | One choice from a list, in a bottom sheet                                                                                                                                                                    | Long free-text lists (use search)                                         |
| `BottomSheet`                              | Filters, sort, pickers; `footerAction` for "Show N projects"                                                                                                                                                 | Full flows (use a screen)                                                 |
| `Skeleton`, `SkeletonGroup`                | Loading placeholders in the final shape                                                                                                                                                                      | Full-screen spinners                                                      |
| `EmptyState`                               | Empty lists: why + next step                                                                                                                                                                                 | Blank screens                                                             |
| `ErrorState`                               | Errors with Try again; `compact` banner over cached content                                                                                                                                                  | Raw error messages                                                        |
| `Screen`                                   | Every screen: background, safe areas, tablet width, header/footer slots                                                                                                                                      | Add safe-area padding by hand                                             |
| `Header`                                   | Brand header with back, title, subtitle, icon actions                                                                                                                                                        | Use the navigator's header                                                |
| `StickyActionBar`                          | Project screens: Call · WhatsApp · Enquire, or Expert Advice · Enquire (`PROJECT_ACTIONS.mode` in `src/config/contact.ts`)                                                                                   | Add more than three actions                                               |
| `GalleryViewer`                            | Full-screen photos: swipe, pinch and double-tap zoom, counter, close, Android Back (react-native-zoom-toolkit, ADR 0005)                                                                                     | Inline image carousels (use `ProjectHero`)                                |
| `ProjectMiniCard`                          | Projects kept on the device (Saved rows, Recently viewed tiles): photo, name, locality, price, optional action                                                                                               | Listings from the API (use `ProjectCard`)                                 |
| `VideoReels`                               | MPF social videos: portrait cards (bundled poster, play button, caption), optional last link tile; tapping opens `VideoViewer`. Use through `useSocialVideos`                                                | Autoplaying video in lists (data use)                                     |
| `VideoViewer`                              | Full-screen video: plays on open with native controls, caption, loading and retry, close, Android Back (expo-video, ADR 0006)                                                                                | Inline players                                                            |
| `Checkbox`                                 | Required agreements (lead consent); 48 dp target, checked state and error announced                                                                                                                          | Lists of options (use `Chip` or `RadioList`)                              |
| `OtpInput`                                 | One-time codes: one real field (paste, SMS autofill) drawn as boxes                                                                                                                                          | Any other numeric input                                                   |
| `Toast`, `useToast`                        | Short confirmations ("Enquiry sent")                                                                                                                                                                         | Errors that need a decision                                               |
| `RadioList`                                | One choice from a short list in a sheet (sort, city)                                                                                                                                                         | Long lists without search                                                 |
| `SearchField`                              | Search inputs: icon, search key, clear button; `onHeader` on the green header                                                                                                                                | Plain text inputs (use `Input`)                                           |
| `HighlightedText`                          | Search suggestions: the matched part in bold                                                                                                                                                                 | Emphasis in body copy                                                     |
| `OfflineBanner`                            | Cached content shown while the latest refresh failed for lack of network                                                                                                                                     | Errors with no cached content (use `ErrorState`)                          |
| `RichText`                                 | HTML from the API (descriptions, FAQ answers, city guides, blog): design-system text, links via the deep-link map, tables scroll sideways; `collapsedLines` = preview + Read more, parsed only when expanded | Text the app writes itself; `dangerouslySetInnerHTML`-style WebViews      |
| `Accordion`, `AccordionItem`               | FAQs and other question/answer lists; content renders only when open, `expanded` state announced                                                                                                             | Navigation or tabs                                                        |

## Adding to the system

1. Check the style guide — the thing may already exist.
2. Build it in `src/components/ui/` from tokens only, with light + dark, screen-reader labels and
   48 dp targets.
3. Add it (with its states) to `/dev/components` and a row to the table above.
4. Add a test in `src/components/ui/__tests__/`.
