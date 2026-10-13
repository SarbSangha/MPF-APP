# Known issues

Open items to investigate in the release QA phase. Add the date and what was seen; remove an
entry when it is fixed and verified on a device.

| #   | Area          | Issue                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Seen        |
| --- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- |
| 1   | E2E (Maestro) | **`post-property` is unreliable with the on-screen keyboard.** Maestro taps a field while the keyboard-aware scroll is still moving, the tap misses, and the text goes into the previously focused field. 13 Oct 2026: first at the PIN code (step 2), then, after a swipe and a settle-wait were added, at the contact email (step 5). Failed in the end-of-sprint full run and on its one re-run. It passed before the on-screen keyboard was showing on the emulator. To check in release QA on a real phone: fill Post Property by hand, steps 2 and 5, and confirm every field can be reached and typed into. | 13 Oct 2026 |
| 2   | E2E (Maestro) | **`stopApp` / `killApp` do not stop the development build** on this setup, so state leaked between flows (`maestro test .maestro`). Use `bash scripts/e2e.sh`, which force-stops the app with adb before each flow.                                                                                                                                                                                                                                                                                                                                                                                                | 13 Oct 2026 |
| 3   | E2E (Maestro) | **The development build's floating "Tools" button can swallow a tap** near the bottom right of the screen. Flows centre the element before tapping where this happened.                                                                                                                                                                                                                                                                                                                                                                                                                                            | 13 Oct 2026 |
| 4   | Emulator      | **The emulator degrades or exits after hours of use** on this PC (memory pressure): adb drops, timings triple. Reboot it before measuring or before a full E2E run.                                                                                                                                                                                                                                                                                                                                                                                                                                                | 12 Oct 2026 |

## Fixed

- **Keyboard covering forms on Android** (Sprint 5, `155fece`): `<Screen keyboard>` with
  react-native-keyboard-controller. Verified on the emulator with the on-screen keyboard showing;
  `lead-enquire-otp` passes again. To be confirmed on a real phone.

## Last full E2E run (Sprint 5)

13 Oct 2026, development build `f6710684`, freshly rebooted emulator with the on-screen keyboard
showing, `bash scripts/e2e.sh`: **17 of 19 passed**. `blog-list-post-share` failed because a newly
published post shifted the list (fixed in the app, passes on re-run). `post-property` failed and
failed again on its one re-run (issue 1). `contact-call` passes with its return step changed.

## Earlier: full E2E run (Sprint 4)

13 Oct 2026, 1:40 PM, development build `a462925a`, `bash scripts/e2e.sh`: **14 of 15 passed**;
`tabs` failed because the emulator dropped its adb connection (it passed on re-run). After that
run the emulator was restarted with the on-screen keyboard showing, and `tabs` and `search-ace`
were adjusted for it and pass individually; `lead-enquire-otp` and `post-property` failed once
each on that emulator (issues 1 and 2) and were not re-run.
