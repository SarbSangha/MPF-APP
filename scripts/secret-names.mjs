/**
 * Server-only variables from the website. They must never appear in the app: not in its source
 * (check-secrets.mjs) and not in the built bundle (check-bundle-secrets.mjs).
 * The SMS_* keys are the website's SMS provider credentials; the app's lead OTP goes through the
 * website's own routes (src/api/leads/website-otp.ts), so it never needs them.
 */
export const SECRET_NAMES = [
  'BROKER_AUTH_INTERNAL_SECRET',
  'X-Broker-Auth-Secret',
  'SMS_API_URL',
  'SMS_API_KEY',
  'SMS_SENDER_ID',
  'NEXTAUTH_SECRET',
  'LOGIN_PROXY_URL',
  'GOOGLE_CLIENT_SECRET',
  'GOOGLE_MAPS_API_KEY',
  'GOOGLE_MAPS_GEOCODING_API_KEY',
  'MPF_CRM_WEBHOOK_KEY',
  'CRM_RITZ_UID',
  'CRM_RITZ_PWD',
  'ONYX_GTAG_KEY',
  'ELDECO_API_KEY',
];
