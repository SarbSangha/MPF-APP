# 0005 — Gallery zoom library and in-house rich text

- Status: accepted (Sprint 2, approved 12 Oct 2026)
- Date: 2026-10-12

## Gallery: `react-native-zoom-toolkit@5.1.1`

The full-screen gallery needs swipe, pinch zoom, double-tap zoom and pan limits.

| Option                                 | Last release | Reanimated peer | Verdict                                          |
| -------------------------------------- | ------------ | --------------- | ------------------------------------------------ |
| `react-native-zoom-toolkit` 5.1.1      | 2026-08-30   | any (pure JS)   | **Chosen.** Maintained, `Gallery` component, MIT |
| `react-native-awesome-gallery` 0.4.3   | 2024-09-28   | ^3.2.0          | Reanimated 3 only, unmaintained                  |
| `@likashefqet/react-native-image-zoom` | 2024-12-20   | >=2             | Single image, no gallery; stale                  |
| `react-native-image-viewing` 0.2.2     | 2022-05-14   | —               | Abandoned, old Animated API                      |

zoom-toolkit is developed against Reanimated 4.1 / Gesture Handler 2.28 / Worklets 0.5; the app
runs Reanimated 4.5.1 / Gesture Handler 2.32 / Worklets 0.10.1. **Emulator check, 12 Oct 2026:**
open from hero and grid, swipe between photos (counter updates), double-tap zoom in and out,
close button, Android Back closes — all working, no warnings. Pinch can't be driven by `adb`;
verify by hand on a device. No native code, so no new development build was needed. If a future
Reanimated breaks it, the fallback is an in-house viewer (`Gesture.Pinch` + `Gesture.Pan` on
Reanimated), about a day of work; only `components/ui/GalleryViewer.tsx` imports the library.

In Jest the library is replaced by a pager stand-in (`jest.setup.ts`).

## Rich text: in-house `RichText`, no library

The API's HTML uses 25 tags, all rich-text-editor output (survey in docs/api-inventory.md →
"HTML content"). A ~300-line parser + renderer (`components/ui/RichText`) maps them to design-system
text, ignores inline styles (dark mode, text scaling), drops unsafe tags and links, opens website
links in the app and renders tables as a sideways-scrolling grid. Libraries such as
`react-native-render-html` would add a large dependency (and its own CSS handling we would have to
switch off) for a small, known tag set. Revisit if the CMS starts sending images, embeds or
complex layouts.
