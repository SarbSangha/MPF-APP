# 0004 — Version pins that differ from "latest"

- Status: accepted
- Date: 2026-10-10

Expo-pinned versions are used wherever Expo SDK 57 pins one (`npx expo install`). Where a package
had to differ from its newest release:

| Package                         | Pinned            | Newest | Why                                                                                                                                                                                                                      |
| ------------------------------- | ----------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `@testing-library/react-native` | 13.3.3            | 14.1.0 | 14.x depends on `test-renderer` → `react-reconciler` 0.34, which needs React 19.3. Expo SDK 57 ships React 19.2.3. 13.3.3 uses `react-test-renderer` 19.2.3 (exact match). Upgrade with the SDK that ships React ≥ 19.3. |
| `react-native-nitro-modules`    | 0.35.9            | 0.37.1 | The version `react-native-mmkv` 4.3.2 is built and tested against.                                                                                                                                                       |
| `jest` / `@types/jest`          | 29.x              | 30.x   | `jest-expo` 57 is built on Jest 29.                                                                                                                                                                                      |
| `@sentry/react-native`          | ~7.11.0 (planned) | 8.x    | Expo SDK 57 pin.                                                                                                                                                                                                         |

TypeScript 6 no longer includes `@types/*` automatically, so `tsconfig.json` lists `"types": ["jest"]`.
