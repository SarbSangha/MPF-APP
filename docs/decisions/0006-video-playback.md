# 0006 — Video playback: `expo-video`

- Status: accepted (v1.0 release work, approved by the client 2 Nov 2026)
- Date: 2026-11-02

## Context

The website shows "Social Feeds from MPF on Instagram" on Home, Blog, About and Contact: four
fixed MP4 reels hosted on the website's own storage, with captions (`SocialFeedsOfMPF.jsx`). It is
not a live Instagram feed, and the API doesn't serve it. The app had no video player.

## Decision

`expo-video` (~57.0.5, `npx expo install`), Expo's own player: matched to the SDK, maintained with
it, native controls on both platforms. Only `components/ui/VideoViewer.tsx` imports it. Config
plugin: background playback and picture-in-picture off, so no foreground service and no extra
permission.

- The list lives in `src/config/social.ts` (copied from the website, TODO backend #15).
- Data: the files are 12–38 MB. The strip shows bundled posters
  (`scripts/generate-social-posters.mjs`, ffmpeg); a player exists only while the full-screen
  viewer is open, so nothing downloads until a video is tapped, and closing stops it. No disk
  cache.
- `useSocialVideos` (`src/hooks`) gives each screen the same strip, viewer, Instagram tile and
  `video_start` event.

Native code: needs a new development build and new store builds.

In Jest the library is replaced by a stand-in player whose status a test can set (`jest.setup.ts`).
