# Performance

Measured 12 Oct 2026 (Sprint 2). Re-measure after each sprint with the same method, and before
store submission on a release build and a low-end physical phone.

## Setup

| Item      | Value                                                                                                        |
| --------- | ------------------------------------------------------------------------------------------------------------ |
| Device    | Android emulator, Pixel profile `sdk_gphone64_x86_64`, Android 16, 4 cores, 4 GB RAM                         |
| GPU       | Emulator OpenGL ES translator on Intel UHD Graphics (host)                                                   |
| App build | EAS development build (debug native code) running a **production JS bundle**: `expo start --no-dev --minify` |
| Network   | Host Wi-Fi to the live API (`apis.mypropertyfact.in`)                                                        |
| Marks     | `src/lib/perf.ts`, opt-in with `EXPO_PUBLIC_PERF_MARKS=1`; prints `[perf] name key epochMs` to logcat        |

Not a release build: native code is the debug variant and the JS bundle is fetched from Metro
over `adb reverse` at start-up. A release-like build is `npx eas-cli@latest build --profile staging
--platform android` (release APK, no dev client); it wasn't started here because EAS builds are run
only after you approve the command. Emulator rendering is slower than a mid-range phone, so the
scroll numbers are compared with a system app on the same emulator.

## Results

### Listing scroll (fling through 220 projects)

`/projects/all?sort=price-high`, `adb shell dumpsys gfxinfo in.mypropertyfact.app.dev reset`, then
37 flings (`input swipe 540 1900 540 300 60`, 0.7 s apart) until 220 cards had loaded (11 pages,
`[perf] listing_items`), then `dumpsys gfxinfo`.

| Metric          | App listing | Baseline: Android Settings → All apps (same flings) |
| --------------- | ----------- | --------------------------------------------------- |
| Frames rendered | 2,261       | 636                                                 |
| Janky frames    | **12.7 %**  | 18.6 %                                              |
| 50th percentile | 30 ms       | 24 ms                                               |
| 90th percentile | 46 ms       | 48 ms                                               |
| 99th percentile | **73 ms**   | 250 ms                                              |

On this emulator the listing is in line with (tail: better than) a native RecyclerView list. No
blank cells were visible during flings; pages load ahead (`onEndReachedThreshold` 0.6). Verdict:
fine; re-check on a low-end phone.

### Home start

| Measurement                                                           | Runs                       | Result        |
| --------------------------------------------------------------------- | -------------------------- | ------------- |
| Warm start (app in background → front), `am start -W` TotalTime       | 257, 284, 204, 206, 201 ms | **~230 ms**   |
| Cold start → JS running (`js_start`) — dev client + bundle from Metro | 7.1–9.0 s                  | dev-only cost |
| `js_start` → fonts loaded (`fonts_ready`)                             | 555, 560, 606, 616 ms      | **~0.58 s**   |
| fonts → first Home content (`home_content`, from the persisted cache) | 261, 343, 408, 267 ms      | **~0.32 s**   |

The cold-start figure up to `js_start` is the development client (launcher, bundle download and
parse); a release build loads Hermes bytecode from the APK instead. The app's own share of cold start
is about **0.9 s**, and two-thirds of it is loading the Inter fonts at runtime.

### Project detail open (card press → content on screen)

`[perf] project_open` (card press, detail prefetch starts) → `[perf] project_content` (detail data
rendered).

| Case                                 | Runs                                         | Result                       |
| ------------------------------------ | -------------------------------------------- | ---------------------------- |
| First open (network)                 | 664, 747, 1458, 3824, 9427 ms                | median **1.46 s**; API-bound |
| Re-open (cached)                     | 124, 79, 80, 80 ms                           | **~80 ms**                   |
| API alone (`curl`, PC, same network) | detail 0.60–1.29 s; listing page 1.34–3.73 s | backend                      |

First opens are dominated by the API: the 3.8 s and 9.4 s runs coincided with slow API responses
(listing pages took up to 3.7 s at the same time). Rendering a cached project takes ~80 ms.

## Findings and actions

| Finding                                                | Action                                                                                                                                                                             |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fonts load at runtime: ~0.6 s on every cold start      | Embed Inter at build time with the `expo-font` config plugin (no JS loading). Native change → batch with the next development build (Sprint 3 maps), as agreed for `expo-network`. |
| API latency: detail 0.6–1.3 s, listing pages 1.3–3.7 s | Backend #24: faster `get-projects-in-parts` and `projects/get` (server-side caching, gzip). Images: backend #9. App already prefetches on press and shows cached data instantly.   |
| Listing scroll                                         | No change needed on emulator; verify on a low-end phone.                                                                                                                           |
| Detail render from cache ~80 ms                        | No change needed.                                                                                                                                                                  |

## How to re-run

```bash
# 1. Production JS with marks (stop any other Metro first)
EXPO_PUBLIC_PERF_MARKS=1 npx expo start --dev-client --no-dev --minify
adb reverse tcp:8081 tcp:8081

# 2. Marks
adb logcat -s ReactNativeJS:I | grep "\[perf\]"

# 3. Scroll jank
adb shell dumpsys gfxinfo in.mypropertyfact.app.dev reset
#    …fling the listing…
adb shell dumpsys gfxinfo in.mypropertyfact.app.dev

# 4. Warm start
adb shell input keyevent 3 && adb shell am start -W -n in.mypropertyfact.app.dev/.MainActivity
```
