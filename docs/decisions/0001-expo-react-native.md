# 0001 — React Native with Expo, not a WebView wrapper

- Status: accepted
- Date: 2026-10-10

## Context

The app must offer every website feature on Android and iOS. Apple rejects apps that only show a
website (guideline 4.2). The web team works in React/Next.js, and the backend API already exists.

## Decision

One native app in React Native 0.86 on Expo SDK 57 (TypeScript strict, Expo Router), built and
submitted with EAS. Every screen is native; nothing opens in a WebView.

## Consequences

- One codebase for both stores; web developers can contribute.
- Continuous Native Generation: `android/` and `ios/` are generated, never edited.
- Native modules (MMKV, Sentry, Firebase) need a development build (`expo-dev-client`), not Expo Go.
- iOS builds happen in EAS cloud, so a Mac isn't needed for building; testing on iPhone needs a
  development build on a real device once the Apple Developer account exists.
