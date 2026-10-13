# Push notifications

expo-notifications with the Expo push service. Built in Sprint 5; delivery from a server waits
for two things outside the app (see "Not ready yet").

## How it works

| Piece              | Where                                       | Notes                                                                                                      |
| ------------------ | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Device layer       | `src/lib/push.ts`                           | Channels, permission, token, local notifications, tap listeners. Features never import the SDK.            |
| Where a tap goes   | `src/lib/push-link.ts`                      | `data.url` → app route through the website deep-link map. Unknown or unsafe targets open `/notifications`. |
| Token registration | `src/api/push`, `src/config/push.ts`        | Mock now (kept on the device); API stub documents the contract (backend #32).                              |
| State and timing   | `src/stores/push-sync.ts`                   | When to ask, when to register and unregister, the list of received notifications.                          |
| App wiring         | `src/features/notifications/PushBridge.tsx` | Mounted once in the root layout.                                                                           |
| Screens            | `/notifications`, Settings → Notifications  | Received notifications; per-kind switches; "turn on" or "Open Settings" when off.                          |

### Payload (contract for the backend and the Expo push tool)

```json
{
  "to": "ExponentPushToken[…]",
  "title": "Price update: ACE Hanei",
  "body": "Now from ₹ 1.9 Cr",
  "channelId": "priceUpdates",
  "data": { "url": "https://www.mypropertyfact.in/ace-hanei", "topic": "priceUpdates" }
}
```

- `data.url`: a `https://www.mypropertyfact.in/…` URL (project, city, blog post, listing page) or
  one of the app paths `/my-enquiries`, `/saved`, `/notifications`, `/project/{slug}`,
  `/city/{slug}`, `/blog/{slug}`.
- `data.topic` and `channelId`: one of `newProjects`, `priceUpdates`, `enquiryUpdates`, `offers`.
  These are the Settings switches and the Android channels.

### Permission

Never asked at launch. After the first saved project or sent enquiry the app asks in its own
words (a sheet); only "Turn on notifications" shows the system prompt (Android 13+, iOS). "Not
now" is remembered and the question is not repeated; Settings and the Notifications screen offer
"Turn on notifications", or "Open Settings" once the system will not ask again.

### Registration

At start-up, after permission is granted, at sign-in and when a Settings switch changes, the
device registers `{ token, platform, userId, topics }`. Logout and account deletion unregister it.
Without a token (no FCM credentials in the build) nothing is registered.

## Testing

### Tap routing, without a server (works today)

1. Open `mypropertyfact-dev://dev/push-test` (development and staging builds only).
2. Tap a sample, allow notifications, pull down the notification shade and tap the notification.
3. The matching screen opens: project, city, blog or My enquiries. The notification is also listed
   under Notifications.

Verified on the emulator on 13 Oct 2026 (development build `f6710684`): the notification showed
with the app icon, tapping it opened My enquiries, and it appeared in the Notifications list.

### A real push from the Expo push tool (after FCM is set up)

1. `dev/push-test` shows the device's Expo push token. Copy it.
2. Open https://expo.dev/notifications, paste the token, fill in title and body, set the Android
   channel to a topic, and put `{"url":"https://www.mypropertyfact.in/ace-hanei","topic":"priceUpdates"}`
   in the JSON data field.
3. Send. The notification should arrive with the app in the foreground, the background and closed;
   tapping it opens the project.

## Not ready yet

- **FCM credentials (client question 30).** Android cannot receive a push without them. The client
  creates a Firebase project on the company Google account (ideally linked to the website's GA4
  property `G-QCFJENDW3M`); then:
  1. upload `google-services.json` to EAS as a **file** environment variable
     (`GOOGLE_SERVICES_JSON`) for the `development`, `preview` and `production` environments, and
     point `android.googleServicesFile` in `app.config.ts` at `process.env.GOOGLE_SERVICES_JSON`;
  2. upload the FCM v1 service-account key with `eas credentials` (Android → Push Notifications);
  3. make a new build. The file is never committed.
     Until then `getPushToken()` returns null and the push test shows "none".
- **Token endpoint (backend #32).** `src/config/push.ts` stays on the mock until it exists.
- **iOS** needs an Apple developer account and an APNs key (`eas credentials`).
