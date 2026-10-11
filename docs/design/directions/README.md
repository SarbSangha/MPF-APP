# Design directions — Sprint 0

Three visual directions for the app, all keeping the My Property Fact logo, brand green `#0D5834`
and gold `#C9A24D`. Captured on 11 Oct 2026 from the development build on a Pixel 8 emulator
(Android 16), using real data: ACE Hanei and three Noida projects. Live preview:
`/dev/components` in a development build (`?direction=heritage|clarity|signature&scheme=light|dark`).

Every text colour pair in all six palettes passes WCAG AA (`src/theme/directions/__tests__/contrast.test.ts`).
Fonts are the system font for now; Inter is bundled after a direction is chosen.

|                    | A · Heritage                                     | B · Clarity                                                  | C · Signature                                                                                       |
| ------------------ | ------------------------------------------------ | ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| Idea               | Website DNA: classic, premium                    | Calm, neutral, content-first                                 | Image-led, expressive, brochure-like                                                                |
| Header             | Deep green with gold-on-dark logo                | White with tricolour logo                                    | Deep green with gold-on-dark logo                                                                   |
| Background         | Warm ivory                                       | Light grey, white cards                                      | White                                                                                               |
| Cards              | Soft warm shadow, photo edge-to-edge, text below | Flat, hairline border, photo inset with rounded corners      | Large photo, name + price on a dark band over the photo, strong shadow                              |
| Price              | Green, 20 pt bold                                | Near-black, 18 pt bold                                       | Gold on photo, 22 pt extra-bold                                                                     |
| Badges             | Uppercase, solid fills                           | Sentence case, soft tints                                    | Sentence case, solid fills                                                                          |
| Corners (sm/md/lg) | 6 / 10 / 14                                      | 8 / 12 / 16                                                  | 10 / 20 / 28, pill buttons                                                                          |
| Enquire button     | Gold                                             | Green                                                        | Gold                                                                                                |
| Strengths          | Instantly matches the website; feels established | Most scannable on small phones; ages well; easiest to extend | Most striking; photos sell; great in dark mode                                                      |
| Watch-outs         | Ivory + gold can feel dated if overused          | Plainest; brand comes through less                           | Depends on good photos; text-on-photo needs care with poor images; denser data fits less per screen |

## Screenshots

|                   | Light                       | Light · cards                     | Dark                       | Dark · cards                     |
| ----------------- | --------------------------- | --------------------------------- | -------------------------- | -------------------------------- |
| **A · Heritage**  | ![](A-heritage-light.webp)  | ![](A-heritage-light-cards.webp)  | ![](A-heritage-dark.webp)  | ![](A-heritage-dark-cards.webp)  |
| **B · Clarity**   | ![](B-clarity-light.webp)   | ![](B-clarity-light-cards.webp)   | ![](B-clarity-dark.webp)   | ![](B-clarity-dark-cards.webp)   |
| **C · Signature** | ![](C-signature-light.webp) | ![](C-signature-light-cards.webp) | ![](C-signature-dark.webp) | ![](C-signature-dark-cards.webp) |

Notes:

- The round gear button at the top right is Expo's developer-menu shortcut; it only appears in
  development builds.
- Floor-plan chips such as "4BHK" (no space) are shown exactly as the API sends them.
- Parts of a direction can be mixed (e.g. Clarity cards with Heritage's header) — say so when choosing.
