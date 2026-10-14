# Performance

Two sets of numbers: **Sprint 3 on a release build** (EAS `staging` profile, 12 Oct 2026) and the
Sprint 2 numbers on a development build. Re-measure after each sprint with the same method, and
before store submission on a low-end physical phone.

## v1.0 release check — listing scroll (release build, fresh emulator)

Measured 14 Oct 2026 with `bash scripts/perf-fling.sh staging 1` (37 flings through `/projects/all`)
on a **cold-booted** Pixel 8 emulator (default size and font), staging release build `943b8b87`
(commit `850f991`). One run, as agreed for the release phase.

| What                                  | Janky frames | 50th / 90th / 99th | Frames |
| ------------------------------------- | ------------ | ------------------ | ------ |
| App listing, cards 2 → 447            | **1.29 %**   | 24 / 30 / 42 ms    | 2,171  |
| Baseline: Android Settings → All apps | 6.85 %       | 17 / 27 / 69 ms    | 1,110  |

Still well under the system baseline and in line with Sprint 4 (0.76–0.94 %), so nothing was
changed. The real-phone check stays in release QA.

## Sprint 4 — listing scroll re-check (release build, fresh emulator)

Measured 12 Oct 2026 with `bash scripts/perf-fling.sh staging 3` (37 flings through `/projects/all`)
on a **freshly booted** Pixel 8 emulator, staging release build `25247d6b`.

| What                                           | Janky frames           | 50th / 90th / 99th |
| ---------------------------------------------- | ---------------------- | ------------------ |
| App listing, 452 cards (3 runs)                | 0.85 %, 0.94 %, 0.76 % | 24 / 30 / 36–42 ms |
| Baseline: Android Settings → All apps (3 runs) | 5.8 %, 5.5 %, 5.4 %    | 17 / 23 / 32–36 ms |

- **The app scrolls smoother than the system baseline.** The 27–35 % reported in Sprint 3 (below) was
  emulator degradation: it had been running for hours with the PC short of memory and disk, and the
  Sprint 2 code measured the same 26–32 % on it. After a reboot the same build measures under 1 %.
- Cards render once each while scrolling (about 350 renders for 341 cards); release-build memory goes
  from 205 MB on Home to 264 MB after 452 cards.
- Change made: `components/ui/Image` sets expo-image's `recyclingKey`, so a recycled list cell never
  shows the previous project's photo. No other list change was needed.
- Perf marks on a release build: `eas build --profile staging-perf --platform android` (same as
  staging plus `EXPO_PUBLIC_PERF_MARKS=1`; the normal staging and production builds keep marks off).
- Always measure on a freshly booted device. The check on a real mid-range phone moves to the
  release QA phase.

## Sprint 3 — release build (EAS staging)

| Item    | Value                                                                                                        |
| ------- | ------------------------------------------------------------------------------------------------------------ |
| Build   | **Release build**: `eas build --profile staging --platform android`, build `25247d6b`, commit `e88be9a`      |
| What    | Release native code, Hermes bytecode inside the APK, no dev client, no Metro. Universal APK, 120 MB (4 ABIs) |
| Device  | Android emulator, Pixel 8 profile `sdk_gphone64_x86_64`, Android 16, 4 cores, 4 GB RAM (same as Sprint 2)    |
| Network | Host Wi-Fi to the live API (`apis.mypropertyfact.in`), GET only                                              |
| Marks   | Off in this build (`EXPO_PUBLIC_PERF_MARKS` is not set), so timings come from logcat and `am start -W`       |

### Start-up

| Measurement                                                             | Runs                                  | Result      |
| ----------------------------------------------------------------------- | ------------------------------------- | ----------- |
| Cold start, `am start -W` TotalTime (first frame)                       | 1424, 1444, 1601, 1405, 2726 ms       | **~1.4 s**  |
| Cold start → JS running (logcat `Running "main"`)                       | 922, 1203, 1583, 1006, 1453, 988 ms   | **~1.1 s**  |
| Cold start → Home on screen with its first images (first image decoded) | 1658, 2007, 2766, 2325, 2942, 1918 ms | **~2.2 s**  |
| Warm start (background → front), `am start -W` TotalTime                | 185, 137, 178, 188, 154 ms            | **~170 ms** |

Sprint 2 (development build) needed 7–9 s before JS ran, plus ~0.9 s of app work of which ~0.6 s was
loading fonts. In the release build JS runs after ~1.1 s and Home is on screen about a second later;
the fonts are embedded (expo-font config plugin), so that 0.6 s step is gone. Home content came from
the saved cache in every run (the request refreshes it afterwards).

### Listing scroll (37 flings)

`mypropertyfact-staging://projects/all?sort=price-high`, `dumpsys gfxinfo … reset`, 37 flings
(`input swipe 540 1700 540 500 60`, 0.7 s apart), `dumpsys gfxinfo`.

| Metric          | Run 1  | Run 2  | Run 3  | Baseline: Android Settings → All apps (same day, `swipe 540 1900 540 300`) |
| --------------- | ------ | ------ | ------ | -------------------------------------------------------------------------- |
| Cards reached   | 260    | 417    | 495    | —                                                                          |
| Frames rendered | 1,323  | 1,382  | 1,606  | 965                                                                        |
| Janky frames    | 27.0 % | 35.2 % | 28.8 % | 15.3 %                                                                     |
| 50th percentile | 31 ms  | 34 ms  | 34 ms  | 28 ms                                                                      |
| 90th percentile | 69 ms  | 77 ms  | 69 ms  | 42 ms                                                                      |
| 99th percentile | 200 ms | 150 ms | 121 ms | 77 ms                                                                      |

**Superseded by the Sprint 4 re-check above (emulator degradation).** At the time: this is worse than the Sprint 2 figure (12.7 % janky) and worse than the system baseline, and it
needs a follow-up.** What is known:

- The runs are not like-for-like with Sprint 2: the release build loads pages faster, so the same 37
  flings travel through 260–495 cards instead of 220 — roughly twice as many new cards (and images)
  are mounted per second.
- gfxinfo attributes most slow frames to "slow issue draw commands" (446–461 of ~470) and "slow UI
  thread" (373–385); bitmap uploads are a small part (53–66). On this emulator drawing goes through
  the OpenGL ES translator on an Intel UHD GPU, which exaggerates draw cost.
- The host PC was under pressure during these runs (system drive almost full), so the numbers are
  noisier than Sprint 2's.

Action (Sprint 4, before more list screens are added): repeat on a mid-range physical phone; if it
reproduces, profile the project card (image size requested vs displayed, card shadow/elevation,
chips) and re-measure. No blank cells were seen during the flings.

### Not re-measured on the release build

Project detail open (card press → content): it needs the `[perf]` marks, which are off in staging.
The Sprint 2 numbers below stand (first open is API-bound, 0.7–1.5 s typical; cached re-open ~80 ms).
To measure it on a release build, set `EXPO_PUBLIC_PERF_MARKS=1` in the EAS `preview` environment
for one build.

## Sprint 2 — development build

Measured 12 Oct 2026 (Sprint 2).

### Setup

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

### Results

#### Listing scroll (fling through 220 projects)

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

#### Home start

| Measurement                                                           | Runs                       | Result        |
| --------------------------------------------------------------------- | -------------------------- | ------------- |
| Warm start (app in background → front), `am start -W` TotalTime       | 257, 284, 204, 206, 201 ms | **~230 ms**   |
| Cold start → JS running (`js_start`) — dev client + bundle from Metro | 7.1–9.0 s                  | dev-only cost |
| `js_start` → fonts loaded (`fonts_ready`)                             | 555, 560, 606, 616 ms      | **~0.58 s**   |
| fonts → first Home content (`home_content`, from the persisted cache) | 261, 343, 408, 267 ms      | **~0.32 s**   |

The cold-start figure up to `js_start` is the development client (launcher, bundle download and
parse); a release build loads Hermes bytecode from the APK instead. The app's own share of cold start
is about **0.9 s**, and two-thirds of it is loading the Inter fonts at runtime.

#### Project detail open (card press → content on screen)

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

| Finding                                                | Action                                                                                                                                                                           |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fonts load at runtime: ~0.6 s on every cold start      | **Done in Sprint 3**: Inter is embedded with the `expo-font` config plugin; the release build shows Home ~1.1 s after JS starts.                                                 |
| API latency: detail 0.6–1.3 s, listing pages 1.3–3.7 s | Backend #24: faster `get-projects-in-parts` and `projects/get` (server-side caching, gzip). Images: backend #9. App already prefetches on press and shows cached data instantly. |
| Listing scroll                                         | No change needed on emulator; verify on a low-end phone.                                                                                                                         |
| Detail render from cache ~80 ms                        | No change needed.                                                                                                                                                                |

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
