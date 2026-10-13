# Known issues

Open items to investigate in the release QA phase. Add the date and what was seen; remove an
entry when it is fixed and verified on a device.

| #   | Area          | Issue                                                                                                                                                                                                                                                                                                                                                                                                                                    | Seen        |
| --- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| 1   | E2E (Maestro) | **`post-property`: the PIN-code tap can miss.** With the keyboard open the footer button floats above it and can cover the PIN-code field; Maestro still counts the field as visible and taps the footer area, so the digits go into Locality. Failed twice on 13 Oct 2026 (development build `f6710684`). A swipe was added before the tap; not re-run yet (next: the end-of-sprint full run). A person can scroll the field into view. | 13 Oct 2026 |
| 5   | E2E (Maestro) | **`contact-call`: returning from the Phone app.** The app part passes (Contact opens, the dialler shows the sales number), but pressing Back twice left the flow in the Phone app. Failed twice on 13 Oct 2026; changed to return through the contact link, not re-run yet (next: the end-of-sprint full run).                                                                                                                           | 13 Oct 2026 |
| 2   | E2E (Maestro) | **`stopApp` / `killApp` do not stop the development build** on this setup, so state leaked between flows (`maestro test .maestro`). Use `bash scripts/e2e.sh`, which force-stops the app with adb before each flow.                                                                                                                                                                                                                      | 13 Oct 2026 |
| 3   | E2E (Maestro) | **The development build's floating "Tools" button can swallow a tap** near the bottom right of the screen. Flows centre the element before tapping where this happened.                                                                                                                                                                                                                                                                  | 13 Oct 2026 |
| 4   | Emulator      | **The emulator degrades or exits after hours of use** on this PC (memory pressure): adb drops, timings triple. Reboot it before measuring or before a full E2E run.                                                                                                                                                                                                                                                                      | 12 Oct 2026 |

## Fixed

- **Keyboard covering forms on Android** (Sprint 5, `155fece`): `<Screen keyboard>` with
  react-native-keyboard-controller. Verified on the emulator with the on-screen keyboard showing;
  `lead-enquire-otp` passes again. To be confirmed on a real phone.

## Last full E2E run (Sprint 4)

13 Oct 2026, 1:40 PM, development build `a462925a`, `bash scripts/e2e.sh`: **14 of 15 passed**;
`tabs` failed because the emulator dropped its adb connection (it passed on re-run). After that
run the emulator was restarted with the on-screen keyboard showing, and `tabs` and `search-ace`
were adjusted for it and pass individually; `lead-enquire-otp` and `post-property` failed once
each on that emulator (issues 1 and 2) and were not re-run.
